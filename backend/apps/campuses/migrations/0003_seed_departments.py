from django.db import migrations

DEPARTMENTS = [
    ("Computer Science & Engineering", "CSE"),
    ("Electronics & Communication Engineering", "ECE"),
    ("Mechanical Engineering", "ME"),
    ("Civil Engineering", "CE"),
    ("Business Administration", "MBA"),
]


def seed_departments(apps, schema_editor):
    College = apps.get_model("campuses", "College")
    Department = apps.get_model("campuses", "Department")
    for college in College.objects.all():
        for name, code in DEPARTMENTS:
            Department.objects.get_or_create(college=college, code=code, defaults={"name": name})


def remove_departments(apps, schema_editor):
    Department = apps.get_model("campuses", "Department")
    Department.objects.filter(code__in=[c[1] for c in DEPARTMENTS]).delete()


class Migration(migrations.Migration):

    dependencies = [
        ("campuses", "0002_seed_colleges"),
    ]

    operations = [
        migrations.RunPython(seed_departments, remove_departments),
    ]
