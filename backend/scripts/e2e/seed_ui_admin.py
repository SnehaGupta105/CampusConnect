import os, sys, django
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.dev")
django.setup()
from django.conf import settings
if "sqlite" not in settings.DATABASES["default"]["ENGINE"]:
    raise SystemExit("Refusing to run: this script creates users and data. Point DB_ENGINE at a throwaway SQLite file first (see TESTING.md).")
from django.utils import timezone
from apps.accounts.models import User, Profile, Role
from apps.campuses.models import College, Department, Hostel, Room
from apps.complaints.models import Complaint
from apps.donations.models import Donation
from apps.queues.models import QueueService, QueueToken

col = College.objects.get(code="BBDU"); cse = Department.objects.get(college=col, code="CSE")
hA = Hostel.objects.create(college=col, name="Boys Hostel A", hostel_type="boys"); rA = Room.objects.create(hostel=hA, room_number="1")
def mk(email, name, role, n, status="approved", hostel=None):
    u = User.objects.create_user(email=email, password="Str0ng!Pass")
    Profile.objects.create(user=u, full_name=name, phone="+919000000000", role=Role.objects.get(name=role), college=col, department=cse, id_number=f"UA{n}",
        course="B.Tech", year_or_semester="2nd Year", is_hostel_resident=bool(hostel), hostel=hostel, room=rA if hostel else None, verification_status=status)
    return u
stu = mk("stu@x.com", "Sam Student", "student", 1, hostel=hA); stu2 = mk("stu2@x.com", "Sia Second", "student", 2)
adm = mk("adm@x.com", "Asha Admin", "admin", 3); acct = mk("acct@x.com", "Anil Accounts", "account_office", 4)
mk("pendfac@x.com", "Pending Faculty", "faculty", 5, status="pending")
for i in range(5):
    Complaint.objects.create(reporter=stu, college=col, title=f"Complaint {i}", description="x", category="water" if i < 3 else "wifi", building="Boys Hostel A")
Complaint.objects.filter(title__in=["Complaint 0", "Complaint 1"]).update(status="resolved", resolved_at=timezone.now())
for i in range(3): Donation.objects.create(donor=stu2, college=col, title=f"Book {i}", category="books", pickup_location="x")
svc = QueueService.objects.get(college=col, name="Account Office")
for i, u in enumerate((stu, stu2)): QueueToken.objects.create(service=svc, user=u, queue_date=timezone.localdate(), number=i + 1, status="waiting")
print("seeded")
