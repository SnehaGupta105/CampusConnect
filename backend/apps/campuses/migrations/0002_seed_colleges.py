from django.db import migrations

COLLEGES = [
    ("BBD University", "BBDU"),
    ("NITM", "NITM"),
    ("ITM", "ITM"),
    ("Other", "OTHER"),
]


def seed_colleges(apps, schema_editor):
    College = apps.get_model("campuses", "College")
    for name, code in COLLEGES:
        College.objects.get_or_create(code=code, defaults={"name": name, "is_active": True})


def remove_colleges(apps, schema_editor):
    College = apps.get_model("campuses", "College")
    College.objects.filter(code__in=[c[1] for c in COLLEGES]).delete()


class Migration(migrations.Migration):

    dependencies = [
        ("campuses", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(seed_colleges, remove_colleges),
    ]
