"""Доработки API для фронтенда: карточки опросов, итоги завершённых опросов, жалобы для модератора."""

from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APIClient, APITestCase

from core.models import Role, User

PASSWORD = "Polls-Strong-Password-294!"


@override_settings(
    COOKIE_SECURE=False,
    PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"],
)
class FrontendSupportTests(APITestCase):
    def setUp(self):
        cache.clear()
        for name in ["user", "moderator", "admin"]:
            Role.objects.get_or_create(name=name)
        self.owner = User.objects.create_user("owner@example.com", "Owner", PASSWORD)
        self.member = User.objects.create_user("member@example.com", "Member", PASSWORD)
        self.mod = User.objects.create_user(
            "mod@example.com", "Moderator", PASSWORD, role=Role.objects.get(name="moderator")
        )
        self.client.force_authenticate(self.owner)

    def create_poll(self, questions=1, **extra):
        data = {
            "title": f"Опрос из {questions}",
            "questions": [
                {"text": f"Вопрос {i}", "type": "single", "options": [{"text": "Первый"}, {"text": "Второй"}]}
                for i in range(questions)
            ],
            **extra,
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
        response = self.client.post(f"/api/polls/{poll['slug']}/vote", {"answers": answers})
        self.assertEqual(response.status_code, 200, response.data)

    def close(self, poll):
        self.client.force_authenticate(self.owner)
        self.assertEqual(self.client.post(f"/api/polls/{poll['slug']}/close").status_code, 200)

    def test_finished_results_open_to_everyone(self):
        poll = self.create_poll()
        self.vote(self.member, poll, 0)
        outsider = User.objects.create_user("x@example.com", "Outsider", PASSWORD)
        self.client.force_authenticate(outsider)
        self.assertEqual(self.client.get(f"/api/polls/{poll['slug']}/results").status_code, 403)
        self.close(poll)
        self.client.force_authenticate(outsider)
        self.assertEqual(self.client.get(f"/api/polls/{poll['slug']}/results").status_code, 200)
        detail = self.client.get(f"/api/polls/{poll['slug']}").data
        self.assertTrue(detail["results_available"])
        guest = APIClient()
        self.assertEqual(guest.get(f"/api/polls/{poll['slug']}/results").status_code, 200)

    def test_registered_finished_results_still_need_login(self):
        poll = self.create_poll(access_mode="registered")
        self.close(poll)
        self.assertEqual(APIClient().get(f"/api/polls/{poll['slug']}/results").status_code, 401)

    def test_summary_has_questions_count_and_top_option(self):
        single = self.create_poll(1)
        survey = self.create_poll(3)
        self.vote(self.member, single, 1)
        self.vote(self.member, survey, 0)
        self.close(single)
        self.close(survey)
        items = {p["slug"]: p for p in APIClient().get("/api/polls?status=finished").data["items"]}
        self.assertEqual(items[single["slug"]]["questions_count"], 1)
        self.assertEqual(
            items[single["slug"]]["top_option"], {"text": "Второй", "votes": 1, "percent": 100.0}
        )
        self.assertEqual(items[survey["slug"]]["questions_count"], 3)
        self.assertIsNone(items[survey["slug"]]["top_option"])

    def test_active_poll_has_no_top_option(self):
        poll = self.create_poll(1)
        self.vote(self.member, poll, 0)
        item = APIClient().get("/api/polls?status=active").data["items"][0]
        self.assertEqual(item["slug"], poll["slug"])
        self.assertIsNone(item["top_option"])

    def test_report_list_describes_target(self):
        poll = self.create_poll()
        self.client.force_authenticate(self.member)
        comment = self.client.post(f"/api/polls/{poll['slug']}/comments", {"text": "Плохой текст"}).data
        self.client.force_authenticate(self.owner)
        self.client.post("/api/reports", {"comment_id": comment["id"], "reason": "Грубость"})
        self.client.post("/api/reports", {"poll_slug": poll["slug"], "reason": "Спам"})
        self.client.force_authenticate(self.mod)
        items = self.client.get("/api/moderation/reports").data["items"]
        by_reason = {r["reason"]: r for r in items}
        on_comment, on_poll = by_reason["Грубость"], by_reason["Спам"]
        self.assertEqual(on_comment["comment_text"], "Плохой текст")
        self.assertEqual(on_comment["poll_slug"], poll["slug"])
        self.assertEqual(on_comment["target_user"]["nickname"], "Member")
        self.assertEqual(on_comment["reporter"]["nickname"], "Owner")
        self.assertIsNone(on_poll["comment_text"])
        self.assertEqual(on_poll["poll_title"], poll["title"])
        self.assertEqual(on_poll["target_user"]["nickname"], "Owner")
        self.assertNotIn("email", on_poll["target_user"])
