import os, sys, django
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.dev")
django.setup()
from django.conf import settings
if "sqlite" not in settings.DATABASES["default"]["ENGINE"]:
    raise SystemExit("Refusing to run: this script creates users and data. Point DB_ENGINE at a throwaway SQLite file first (see TESTING.md).")
from datetime import timedelta
from django.utils import timezone
from apps.accounts.models import User, Profile, Role
from apps.campuses.models import College, Department, Hostel
from apps.complaints.models import Complaint
from apps.lost_found.models import LostItem, FoundItem
from apps.lost_found import services as lf

col = College.objects.get(code="BBDU"); cse = Department.objects.get(college=col, code="CSE")
Hostel.objects.create(college=col, name="Boys Hostel A", hostel_type="boys")
def mk(email, name, role, n):
    u = User.objects.create_user(email=email, password="Str0ng!Pass")
    Profile.objects.create(user=u, full_name=name, phone="+919000000000", role=Role.objects.get(name=role), college=col, department=cse,
        id_number=f"AI{n}", course="B.Tech", year_or_semester="2nd Year", verification_status="approved")
    return u
stu = mk("stu@x.com", "Sam Student", "student", 1); other = mk("fin@x.com", "Finn Finder", "student", 2); adm = mk("adm@x.com", "Asha Admin", "admin", 3)
# some history so insights have something to say
for i in range(6):
    Complaint.objects.create(reporter=stu, college=col, title=f"No water in hostel {i}", description="No water since morning", category="water", building="Boys Hostel A", priority="high", ai_category="water")
Complaint.objects.create(reporter=stu, college=col, title="Wifi down", description="wifi slow", category="wifi", ai_category="wifi")
now = timezone.now()
lost = LostItem.objects.create(reporter=stu, college=col, item_name="Black wallet", category="accessories", description="Black leather wallet with ID card", location="Library main hall", lost_at=now - timedelta(hours=5))
found = FoundItem.objects.create(finder=other, college=col, item_name="Black leather walet", category="accessories", description="Found a purse with ID card near the library", location="Central library", found_at=now - timedelta(hours=1))
lf.match_found_item(found)   # run the real matcher so the UI has a match to explain
print("seeded")
