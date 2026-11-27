# EXPLAIN ANALYZE ключевых запросов (те же QuerySet, что во views/services). Запуск: manage.py shell < explain.py
import json
import os
import re
import statistics
from django.db.models import Q
from django.utils import timezone
from core.models import Comment, Poll, Report, Response, User, Warning

now = timezone.now()
author = User.objects.filter(email="u1234@bench.test").first()
poll = Poll.objects.filter(slug="b0012345").first()
base = Poll.objects.filter(visibility="public").exclude(status="draft")
cases = {
    "Планировщик: опросы, которым пора сменить статус": Poll.objects.filter(
        Q(status="draft", starts_at__lte=now) | Q(status="active", ends_at__lte=now)
    ).values_list("pk", flat=True),
    "Каталог: популярные (sort=popular)": base.order_by("-responses_count", "-pk")[:20],
    "Каталог: поиск по названию (q=№12345)": base.filter(title__icontains="№12345").order_by(
        "-created_at", "-pk"
    )[:20],
    "Профиль: мои опросы автора": Poll.objects.filter(author=author).order_by("-created_at", "-pk")[:20],
    "Модерация: новые жалобы": Report.objects.filter(status="new").order_by("-created_at", "-pk")[:20],
    "Админка: действующие предупреждения": Warning.objects.filter(
        user=author, created_at__gt=now - timezone.timedelta(days=30)
    ),
    "Опрос: комментарии по порядку": Comment.objects.filter(poll=poll).order_by("created_at", "pk")[:50],
    "Опрос: список проголосовавших": Response.objects.filter(poll=poll).order_by("created_at", "pk")[:50],
}
out = {}
for name, qs in cases.items():
    times, plan = [], ""
    for _ in range(7):
        plan = qs.explain(analyze=True, buffers=True)
        times.append(float(re.search(r"Execution Time: ([\d.]+)", plan).group(1)))
    out[name] = {"ms": round(statistics.median(times), 3), "plan": plan, "sql": str(qs.query)}
label = os.environ.get("BENCH_LABEL", "before")
json.dump(
    out,
    open(os.path.join(os.environ.get("BENCH_DIR", "."), f"explain_{label}.json"), "w"),
    ensure_ascii=False,
    indent=1,
)
for k, v in out.items():
    first = [line for line in v["plan"].splitlines() if "Scan" in line or "Sort" in line][:2]
    print(f"{v['ms']:>10.3f} ms  {k}\n            " + "\n            ".join(s.strip() for s in first))
