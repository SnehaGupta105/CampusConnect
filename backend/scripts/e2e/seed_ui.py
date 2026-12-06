import os, sys, django
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.dev")
django.setup()
from django.conf import settings
if "sqlite" not in settings.DATABASES["default"]["ENGINE"]:
    raise SystemExit("Refusing to run: this script creates users and data. Point DB_ENGINE at a throwaway SQLite file first (see TESTING.md).")
from apps.accounts.models import User, Profile, Role
from apps.campuses.models import College, Department
col = College.objects.get(code="BBDU"); dept = Department.objects.filter(college=col).first()
def mk(email, name, role, n):
    u = User.objects.create_user(email=email, password="Str0ng!Pass")
    Profile.objects.create(user=u, full_name=name, phone="+919000000000", role=Role.objects.get(name=role), college=col,
        department=dept, id_number=f"UI{n}", course="B.Tech", year_or_semester="2nd Year", verification_status="approved")
mk("sneha@x.com", "Sneha Sharma", "student", 1); mk("acct@x.com", "Anil Accounts", "account_office", 2)
print("seeded")
