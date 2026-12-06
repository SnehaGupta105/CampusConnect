from django.db import migrations

# (name, token prefix, description, staff_role — blank means administrators only)
DEFAULT_SERVICES = [
    ("Account Office", "A", "Fees, receipts and scholarships", "account_office"),
    ("T&P Cell", "T", "Training & placement queries", "tp_cell"),
    ("Hostel Office", "H", "Room, leave and hostel paperwork", "hostel_staff"),
    ("Student Help Desk", "S", "General student queries", ""),
    ("Department Office", "D", "Department paperwork and certificates", "faculty"),
    ("Library", "L", "Issue, return and library membership", ""),
]


def seed(apps, schema_editor):
    College = apps.get_model("campuses", "College")
    QueueService = apps.get_model("queues", "QueueService")
    for college in College.objects.all():
        for name, prefix, desc, role in DEFAULT_SERVICES:
            QueueService.objects.get_or_create(
                college=college, name=name,
                defaults={"prefix": prefix, "description": desc, "staff_role": role},
            )


def unseed(apps, schema_editor):
    QueueService = apps.get_model("queues", "QueueService")
    QueueService.objects.filter(name__in=[s[0] for s in DEFAULT_SERVICES], tokens__isnull=True).delete()


class Migration(migrations.Migration):
    dependencies = [("queues", "0001_initial"), ("campuses", "0003_seed_departments")]
    operations = [migrations.RunPython(seed, unseed)]
