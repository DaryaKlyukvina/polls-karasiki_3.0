"""Проверки после оптимизации: число SQL-запросов не растёт с объёмом данных, индексы есть и применимы."""

from django.core.cache import cache
from django.db import connection
from django.test import override_settings
from django.test.utils import CaptureQueriesContext
from django.utils import timezone
from rest_framework.test import APIClient, APITestCase

from core.models import Ban, Poll, Role, User, Warning

PASSWORD = "Polls-Strong-Password-294!"


@override_settings(
    COOKIE_SECURE=False,
    PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"],
)
class OptimizationTests(APITestCase):
    def setUp(self):
        cache.clear()
        for name in ["user", "moderator", "admin"]:
            Role.objects.get_or_create(name=name)
        self.owner = User.objects.create_user("owner@example.com", "Owner", PASSWORD)
        self.admin = User.objects.create_user(
            "admin@example.com", "Admin", PASSWORD, role=Role.objects.get(name="admin")
        )
        self.voters = [User.objects.create_user(f"v{i}@example.com", f"Voter{i}", PASSWORD) for i in range(3)]

    def create_poll(self, questions=1, options=2):
        self.client.force_authenticate(self.owner)
        data = {
            "title": f"Опрос из {questions}",
            "questions": [
                {
                    "text": f"Вопрос {i}",
                    "type": "single",
                    "options": [{"text": f"Вариант {j}"} for j in range(options)],
                }
                for i in range(questions)
            ],
        }
        poll = self.client.post("/api/polls", data).data
        self.client.post(f"/api/polls/{poll['slug']}/publish", {})
        return poll

    def vote(self, user, poll, option_index):
        self.client.force_authenticate(user)
        answers = [
            {"question_id": q["id"], "option_ids": [q["options"][option_index]["id"]]}
            for q in poll["questions"]
        ]
        self.assertEqual(
            self.client.post(f"/api/polls/{poll['slug']}/vote", {"answers": answers}).status_code, 200
        )

    def finished_polls(self, count):
        polls = []
        for _ in range(count):
            poll = self.create_poll()
            for user, option in zip(self.voters, (1, 1, 0)):
                self.vote(user, poll, option)
            self.client.force_authenticate(self.owner)
            self.client.post(f"/api/polls/{poll['slug']}/close")
            polls.append(poll)
        return polls

    def count_queries(self, client, url):
        with CaptureQueriesContext(connection) as ctx:
            response = client.get(url)
        self.assertEqual(response.status_code, 200)
        return len(ctx.captured_queries), response.data

    def test_catalog_queries_do_not_grow_with_cards(self):
        guest = APIClient()
        self.finished_polls(2)
        small, _ = self.count_queries(guest, "/api/polls?status=finished")
        self.finished_polls(6)
        large, data = self.count_queries(guest, "/api/polls?status=finished")
        self.assertEqual(len(data["items"]), 8)
        self.assertEqual(small, large)
        self.assertLessEqual(large, 5)

    def test_batched_top_option_matches_results(self):
        (poll,) = self.finished_polls(1)
        item = APIClient().get("/api/polls?status=finished").data["items"][0]
        results = APIClient().get(f"/api/polls/{poll['slug']}/results").data
        leader = max(results["questions"][0]["options"], key=lambda o: o["votes"])
        self.assertEqual(item["top_option"]["text"], leader["text"])
        self.assertEqual(item["top_option"], {"text": "Вариант 1", "votes": 2, "percent": 66.67})

    def test_top_option_tie_prefers_first_option(self):
        poll = self.create_poll()
        self.vote(self.voters[0], poll, 1)
        self.vote(self.voters[1], poll, 0)
        self.client.force_authenticate(self.owner)
        self.client.post(f"/api/polls/{poll['slug']}/close")
        item = APIClient().get("/api/polls?status=finished").data["items"][0]
        self.assertEqual(item["top_option"]["text"], "Вариант 0")

    def test_poll_detail_queries_do_not_grow_with_questions(self):
        guest = APIClient()
        short = self.create_poll(questions=1)
        long = self.create_poll(questions=8, options=5)
        small, _ = self.count_queries(guest, f"/api/polls/{short['slug']}")
        large, data = self.count_queries(guest, f"/api/polls/{long['slug']}")
        self.assertEqual(len(data["questions"]), 8)
        self.assertEqual(small, large)

    def test_admin_user_list_counts_are_correct_and_batched(self):
        self.create_poll()
        self.create_poll()
        Warning.objects.create(user=self.owner, reason="старое")
        Ban.objects.create(user=self.owner, reason="бан", unbanned_at=timezone.now())
        Warning.objects.create(user=self.owner, reason="новое")
        Warning.objects.create(user=self.voters[0], reason="одно")
        self.client.force_authenticate(self.admin)
        small, _ = self.count_queries(self.client, "/api/admin/users?limit=50")
        for i in range(10):
            User.objects.create_user(f"extra{i}@example.com", f"Extra{i}", PASSWORD)
        large, data = self.count_queries(self.client, "/api/admin/users?limit=50")
        self.assertEqual(small, large)
        rows = {u["nickname"]: u for u in data["items"]}
        self.assertEqual(rows["Owner"]["polls_count"], 2)
        self.assertEqual(rows["Owner"]["warnings_count"], 1)
        self.assertEqual(rows["Voter0"]["warnings_count"], 1)
        self.assertEqual(rows["Voter1"]["warnings_count"], 0)


class IndexTests(APITestCase):
    EXPECTED = {
        "polls": {
            "polls_catalog_new_idx",
            "polls_catalog_popular_idx",
            "polls_due_start_idx",
            "polls_due_end_idx",
            "polls_title_trgm_idx",
        },
        "reports": {"reports_queue_idx"},
    }

    def setUp(self):
        if connection.vendor != "postgresql":
            self.skipTest("Индексы проверяются на PostgreSQL")

    def test_indexes_exist(self):
        with connection.cursor() as cursor:
            cursor.execute("SELECT tablename, indexname FROM pg_indexes WHERE schemaname = current_schema()")
            present = {}
            for table, name in cursor.fetchall():
                present.setdefault(table, set()).add(name)
        for table, names in self.EXPECTED.items():
            self.assertTrue(names <= present.get(table, set()), names - present.get(table, set()))

    def plan(self, queryset):
        # На пустой таблице планировщик выбирает Seq Scan, поэтому отключаем его: так видно,
        # что условие запроса совпадает с индексом и индекс применим.
        with connection.cursor() as cursor:
            cursor.execute("SET LOCAL enable_seqscan = off")
            return queryset.explain()

    def test_queries_can_use_indexes(self):
        now = timezone.now()
        base = Poll.objects.filter(visibility="public").exclude(status="draft")
        from django.db.models import Q

        from core.models import Report

        cases = {
            "polls_catalog_popular_idx": base.order_by("-responses_count", "-pk")[:20],
            "polls_catalog_new_idx": base.order_by("-created_at", "-pk")[:20],
            "polls_title_trgm_idx": Poll.objects.filter(title__icontains="котик"),
            "polls_due_start_idx": Poll.objects.filter(
                Q(status="draft", starts_at__lte=now) | Q(status="active", ends_at__lte=now)
            ),
            "reports_queue_idx": Report.objects.filter(status="new").order_by("-created_at", "-pk")[:20],
        }
        for index, queryset in cases.items():
            with self.subTest(index=index):
                self.assertIn(index, self.plan(queryset))
