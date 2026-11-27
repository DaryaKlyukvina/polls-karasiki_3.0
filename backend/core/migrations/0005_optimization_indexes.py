# Индексы для оптимизации запросов каталога, планировщика и модерации.

from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("core", "0004_alter_ban_banned_by_alter_report_reviewed_by"),
    ]

    operations = [
        migrations.AddIndex(
            model_name="poll",
            index=models.Index(
                condition=models.Q(
                    ("visibility", "public"),
                    models.Q(("status", "draft"), _negated=True),
                ),
                fields=["-created_at", "-id"],
                name="polls_catalog_new_idx",
            ),
        ),
        migrations.AddIndex(
            model_name="poll",
            index=models.Index(
                condition=models.Q(
                    ("visibility", "public"),
                    models.Q(("status", "draft"), _negated=True),
                ),
                fields=["-responses_count", "-id"],
                name="polls_catalog_popular_idx",
            ),
        ),
        migrations.AddIndex(
            model_name="poll",
            index=models.Index(
                condition=models.Q(("status", "draft")),
                fields=["starts_at"],
                name="polls_due_start_idx",
            ),
        ),
        migrations.AddIndex(
            model_name="poll",
            index=models.Index(
                condition=models.Q(("status", "active")),
                fields=["ends_at"],
                name="polls_due_end_idx",
            ),
        ),
        migrations.AddIndex(
            model_name="report",
            index=models.Index(fields=["status", "-created_at", "-id"], name="reports_queue_idx"),
        ),
    ]
