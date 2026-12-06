from django.db import migrations


ROLES = [
    ("student", False, "Self-registered, no approval required."),
    ("faculty", True, "Requires Campus Administrator verification."),
    ("tp_cell", True, "Training & Placement Cell — requires verification."),
    ("account_office", True, "Fee/finance office staff — requires verification."),
    ("hostel_staff", True, "Hostel office staff — requires verification."),
    ("mess_staff", True, "Mess office staff — requires verification."),
    ("maintenance_staff", True, "Facilities/maintenance staff — requires verification."),
    ("admin", True, "Platform administrator — never self-registerable."),
]


def seed_roles(apps, schema_editor):
    Role = apps.get_model("accounts", "Role")
    for name, is_privileged, description in ROLES:
        Role.objects.get_or_create(
            name=name, defaults={"is_privileged": is_privileged, "description": description}
        )


def remove_roles(apps, schema_editor):
    Role = apps.get_model("accounts", "Role")
    Role.objects.filter(name__in=[r[0] for r in ROLES]).delete()


class Migration(migrations.Migration):

    dependencies = [
        ("accounts", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(seed_roles, remove_roles),
    ]
