# Число SQL-запросов на ключевых эндпоинтах (запускать: manage.py shell < query_counts.py)
import json
import uuid
from django.db import connection
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APIClient
from core.models import Poll, Response, Answer, User, Role
from core.serializers import save_poll

admin = User.objects.filter(role__name="admin").first()
author, _ = User.objects.get_or_create(
    email="bench.author@example.test",
    defaults={"nickname": "bench_author", "role": Role.objects.get(name="user")},
)
if not Poll.objects.filter(title__startswith="BENCH finished").exists():
    for i in range(20):
        p = save_poll(
            {
                "title": f"BENCH finished {i}",
                "access_mode": "anonymous",
                "visibility": "public",
                "allow_revote": False,
                "comments_enabled": True,
                "questions": [
                    {
                        "text": "Q",
                        "type": "single",
                        "min_choices": 1,
                        "max_choices": 1,
                        "options": [{"text": "A"}, {"text": "B"}],
                    }
                ],
            },
            author=author,
        )
        p.status = "finished"
        p.save()
        for k in range(3):
            r = Response.objects.create(poll=p, voter_token=uuid.uuid4())
            q = p.questions.first()
            Answer.objects.create(response=r, question=q, option=q.options.all()[k % 2])
        p.responses_count = 3
        p.save()
    s = save_poll(
        {
            "title": "BENCH survey",
            "access_mode": "anonymous",
            "visibility": "public",
            "allow_revote": False,
            "comments_enabled": True,
            "questions": [
                {
                    "text": f"Q{i}",
                    "type": "single",
                    "min_choices": 1,
                    "max_choices": 1,
                    "options": [{"text": f"O{j}"} for j in range(5)],
                }
                for i in range(6)
            ],
        },
        author=author,
    )
    s.status = "active"
    s.save()
    for i in range(20):
        User.objects.get_or_create(
            email=f"bench.user{i}@example.test",
            defaults={"nickname": f"bench_user{i}", "role": Role.objects.get(name="user")},
        )
c = APIClient(SERVER_NAME="localhost")
c.force_authenticate(admin)
survey = Poll.objects.get(title="BENCH survey")
cases = {
    "GET /polls?status=finished (20 карточек)": "/api/polls?status=finished&limit=20",
    "GET /polls/{slug} (анкета, 6 вопросов)": f"/api/polls/{survey.slug}",
    "GET /admin/users (20 пользователей)": "/api/admin/users?limit=20",
    "GET /moderation/reports (до 20 жалоб)": "/api/moderation/reports?limit=20",
    "GET /polls/{slug}/comments": f"/api/polls/{survey.slug}/comments",
}
out = {}
for name, url in cases.items():
    with CaptureQueriesContext(connection) as ctx:
        r = c.get(url)
    out[name] = {"status": r.status_code, "queries": len(ctx.captured_queries)}
print(json.dumps(out, ensure_ascii=False, indent=1))
