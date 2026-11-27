# Замеры оптимизации

Скрипты, которыми проверялись индексы и число SQL-запросов (результаты — в Optimization_Report.docx).

1. Отдельная база для замеров (не рабочая!):
   ```bash
   createdb polls_bench
   DATABASE_URL=postgresql://polls:...@127.0.0.1:5433/polls_bench python manage.py migrate core 0004   # «до»
   psql polls_bench -f benchmarks/fill.sql        # 200 000 опросов, 600 000 комментариев, 800 000 ответов…
   ```
2. План и время запросов: `BENCH_LABEL=before python manage.py shell < benchmarks/explain.py`,
   затем `python manage.py migrate` (индексы 0005–0006) и `BENCH_LABEL=after …` ещё раз.
   JSON с планами пишется в каталог из переменной `BENCH_DIR` (по умолчанию текущий).
3. Число SQL-запросов на эндпоинт: `python manage.py shell < benchmarks/query_counts.py`
   (создаёт в базе 21 опрос и пользователей с адресами `bench.*@example.test`).
