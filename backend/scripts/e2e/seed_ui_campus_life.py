import os, sys, django
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.dev")
django.setup()
from django.conf import settings
if "sqlite" not in settings.DATABASES["default"]["ENGINE"]:
    raise SystemExit("Refusing to run: this script creates users and data. Point DB_ENGINE at a throwaway SQLite file first (see TESTING.md).")
from apps.accounts.models import User, Profile, Role
from apps.campuses.models import College, Department, Hostel, Room

col = College.objects.get(code="BBDU"); cse = Department.objects.get(college=col, code="CSE")
hA = Hostel.objects.create(college=col, name="Boys Hostel A", hostel_type="boys", warden_name="Mr. Verma", warden_contact="+919111111111")
room = Room.objects.create(hostel=hA, room_number="101")

def mk(email, name, role, n, hostel=None, room=None):
    u = User.objects.create_user(email=email, password="Str0ng!Pass")
    Profile.objects.create(user=u, full_name=name, phone="+919000000000", role=Role.objects.get(name=role), college=col,
        department=cse, id_number=f"CLU{n}", course="B.Tech", year_or_semester="2nd Year", is_hostel_resident=bool(hostel),
        hostel=hostel, room=room, verification_status="approved")

mk("res@x.com", "Riya Resident", "student", 1, hA, room); mk("day@x.com", "Dev Dayscholar", "student", 2)
mk("tp@x.com", "Tina Placement", "tp_cell", 3); mk("adm@x.com", "Asha Admin", "admin", 4)
mk("hst@x.com", "Harsh Warden", "hostel_staff", 5); mk("mst@x.com", "Meena Mess", "mess_staff", 6)
print("seeded")
