# Поиск по названию (title__icontains -> UPPER(title) LIKE '%...%') через триграммный GIN-индекс.
# Только для PostgreSQL: в локальном режиме USE_SQLITE=1 миграция ничего не делает.
from django.db import migrations

FORWARD = [
    "CREATE EXTENSION IF NOT EXISTS pg_trgm",
    'CREATE INDEX IF NOT EXISTS polls_title_trgm_idx ON polls USING gin ((UPPER("title"::text)) gin_trgm_ops)',
]
BACKWARD = ["DROP INDEX IF EXISTS polls_title_trgm_idx"]


def run(statements):
    def apply(apps, schema_editor):
        if schema_editor.connection.vendor != "postgresql":
            return
        for sql in statements:
            schema_editor.execute(sql)

    return apply


class Migration(migrations.Migration):
    dependencies = [("core", "0005_optimization_indexes")]

    operations = [migrations.RunPython(run(FORWARD), run(BACKWARD))]
