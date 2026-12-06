import os, sys, django, json
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.dev")
django.setup()
from django.conf import settings
if "sqlite" not in settings.DATABASES["default"]["ENGINE"]:
    raise SystemExit("Refusing to run: this script creates users and data. Point DB_ENGINE at a throwaway SQLite file first (see TESTING.md).")
from datetime import timedelta
from django.test import Client
from django.utils import timezone
from apps.accounts.models import User, Profile, Role
from apps.campuses.models import College, Department
from apps.queues.models import QueueService, QueueToken

c = Client(); J = "application/json"
bbdu = College.objects.get(code="BBDU"); nitm = College.objects.get(code="NITM")
dept = Department.objects.filter(college=bbdu).first(); dept2 = Department.objects.filter(college=nitm).first()

def mk(email, role, college=bbdu, d=dept, n=[0]):
    n[0] += 1
    u = User.objects.create_user(email=email, password="Str0ng!Pass")
    Profile.objects.create(user=u, full_name=email.split("@")[0], phone="+919000000000", role=Role.objects.get(name=role),
        college=college, department=d, id_number=f"Q{n[0]}", verification_status="approved")
    r = c.post("/api/auth/login/", data={"email": email, "password": "Str0ng!Pass"}, content_type=J)
    return u, {"HTTP_AUTHORIZATION": "Bearer " + r.json()["access"]}

s1, H1 = mk("s1@x.com", "student"); s2, H2 = mk("s2@x.com", "student"); s3, H3 = mk("s3@x.com", "student"); s4, H4 = mk("s4@x.com", "student")
acct, HA = mk("acct@x.com", "account_office"); hostel, HH = mk("hostel@x.com", "hostel_staff"); adm, HAD = mk("adm@x.com", "admin")
out, HO = mk("outsider@x.com", "student", nitm, dept2)

def ok(cond, msg): assert cond, msg; print("ok  -", msg)
def post(path, H, data=None): return c.post(path, data=data or {}, content_type=J, **H)

r = c.get("/api/queues/services/", **H1); svcs = {s["name"]: s for s in r.json()}
ok(len(svcs) == 6, "6 default services seeded for the college"); acc = svcs["Account Office"]["id"]; lib = svcs["Library"]["id"]
ok(svcs["Account Office"]["can_operate"] is False, "student cannot operate")
ok(c.get("/api/queues/services/", **HA).json()[0]["name"] and any(s["can_operate"] for s in c.get("/api/queues/services/", **HA).json() if s["name"] == "Account Office"), "account staff can operate Account Office")
ok(not any(s["can_operate"] for s in c.get("/api/queues/services/", **HA).json() if s["name"] == "Library"), "account staff cannot operate Library")
ok(any(s["can_operate"] for s in c.get("/api/queues/services/", **HAD).json() if s["name"] == "Library"), "admin can operate Library (blank staff_role)")
ok(all(s["id"] not in (acc,) for s in c.get("/api/queues/services/", **HO).json()), "other college can't see this college's queues")
ok(post(f"/api/queues/services/{acc}/join/", HO).status_code == 404, "other college can't join by id")

t1 = post(f"/api/queues/services/{acc}/join/", H1, {"purpose": "Semester fee"}); ok(t1.status_code == 201 and t1.json()["label"] == "A1", "s1 gets A1")
t2 = post(f"/api/queues/services/{acc}/join/", H2); t3 = post(f"/api/queues/services/{acc}/join/", H3)
ok((t2.json()["label"], t3.json()["label"]) == ("A2", "A3"), "tokens numbered sequentially A2, A3")
ok(post(f"/api/queues/services/{acc}/join/", H1).status_code == 400, "second live token for same service rejected")
ok(t3.json()["people_ahead"] == 2 and t3.json()["estimated_wait_minutes"] == 12 and t3.json()["turn_soon"] is True, "A3: 2 ahead, 12 min estimate, turn_soon")
ok(post(f"/api/queues/services/{acc}/call-next/", H1).status_code == 403, "student cannot call next")
ok(post(f"/api/queues/services/{acc}/call-next/", HH).status_code == 403, "wrong-role staff (hostel) cannot call next")

r = post(f"/api/queues/services/{acc}/call-next/", HA); ok(r.status_code == 200 and r.json()["label"] == "A1" and r.json()["status"] == "serving", "account staff calls A1")
ok(post(f"/api/queues/services/{acc}/call-next/", HA).status_code == 400, "cannot call next while one is being served")
a1, a2, a3 = t1.json()["id"], t2.json()["id"], t3.json()["id"]
mine = c.get("/api/queues/tokens/mine/", **H1).json()["active"][0]; ok(mine["status"] == "serving" and mine["now_serving"] == "A1", "s1 sees own turn via /tokens/mine/")
ok(c.get("/api/queues/tokens/mine/", **H2).json()["active"][0]["people_ahead"] == 1, "A2 sees 1 ahead (the one being served)")

ok(post(f"/api/queues/tokens/{a1}/complete/", H1).status_code == 403, "student cannot complete a token")
ok(post(f"/api/queues/tokens/{a1}/complete/", HA).json()["status"] == "served", "A1 completed")
ok(post(f"/api/queues/tokens/{a1}/feedback/", H1, {"rating": 5, "comment": "Fast"}).json()["feedback_rating"] == 5, "s1 leaves feedback")
ok(post(f"/api/queues/tokens/{a1}/feedback/", H1, {"rating": 4}).status_code == 400, "double feedback rejected")
ok(post(f"/api/queues/tokens/{a1}/feedback/", H2, {"rating": 1}).status_code == 403, "feedback on someone else's token rejected")
ok(post(f"/api/queues/tokens/{a2}/feedback/", H2, {"rating": 3}).status_code == 400, "feedback before being served rejected")
ok(post(f"/api/queues/tokens/{a1}/feedback/", H1, {"rating": 9}).status_code == 400, "rating out of range rejected")

post(f"/api/queues/services/{acc}/call-next/", HA)  # A2
ok(post(f"/api/queues/tokens/{a2}/skip/", HA).json()["status"] == "skipped", "A2 skipped (no-show)")
post(f"/api/queues/services/{acc}/call-next/", HA)  # A3
ok(post(f"/api/queues/tokens/{a2}/recall/", HA).status_code == 400, "recall blocked while A3 is being served")
post(f"/api/queues/tokens/{a3}/complete/", HA)
ok(post(f"/api/queues/tokens/{a2}/recall/", HA).json()["status"] == "serving", "A2 recalled once counter is free")
post(f"/api/queues/tokens/{a2}/complete/", HA)

# live average replaces the default after 3+ samples
for t in QueueToken.objects.filter(service_id=acc, status="served"):
    t.called_at = t.finished_at - timedelta(minutes=10); t.save()
s5, H5 = mk("s5@x.com", "student"); post(f"/api/queues/services/{acc}/join/", H5)
snap = [s for s in c.get("/api/queues/services/", **H5).json() if s["name"] == "Account Office"][0]
ok(snap["avg_service_minutes"] == 10 and snap["waiting_count"] == 1, "estimate uses live average (10 min) after 3 served")

# pause / resume
ok(post(f"/api/queues/services/{acc}/pause/", H1).status_code == 403, "student cannot pause")
ok(post(f"/api/queues/services/{acc}/pause/", HA).json()["status"] == "paused", "staff pauses queue")
ok(post(f"/api/queues/services/{acc}/join/", H4).status_code == 400, "joining a paused queue rejected")
ok(post(f"/api/queues/services/{acc}/call-next/", HA).status_code == 400, "call-next blocked while paused")
ok(post(f"/api/queues/services/{acc}/resume/", HA).json()["status"] == "open", "staff resumes queue")
t4 = post(f"/api/queues/services/{acc}/join/", H4); ok(t4.status_code == 201, "join works again after resume")

# cancel
ok(post(f"/api/queues/tokens/{t4.json()['id']}/cancel/", H3).status_code == 403, "cannot cancel someone else's token")
ok(post(f"/api/queues/tokens/{t4.json()['id']}/cancel/", H4).json()["status"] == "cancelled", "owner cancels own waiting token")

# stale-token expiry across days
stale = QueueToken.objects.get(service_id=acc, user=s5); stale.queue_date = timezone.localdate() - timedelta(days=1); stale.save()
r = post(f"/api/queues/services/{acc}/join/", H5); ok(r.status_code == 201, "yesterday's leftover token expired, user can join again today")
ok(QueueToken.objects.get(pk=stale.pk).status == "expired", "leftover token marked expired")

# board + stats
b = c.get(f"/api/queues/services/{acc}/board/", **HA).json(); ok(b["waiting"][0]["user_name"] == "s5", "board lists waiting people by name for staff")
ok(c.get(f"/api/queues/services/{acc}/board/", **H1).status_code == 403, "student cannot view board")
st = c.get(f"/api/queues/services/{acc}/stats/", **HA).json()
ok(st["today"]["served"] == 3 and st["today"]["cancelled"] == 1 and st["avg_rating_last_30_days"] == 5.0, "stats: 3 served, 1 cancelled, rating 5.0")
ok(len(st["peak_hours_last_7_days"]) == 24, "peak-hour histogram has 24 buckets")
ok(c.get(f"/api/queues/services/{acc}/stats/", **H1).status_code == 403, "student cannot view stats")
ok(post(f"/api/queues/services/{lib}/join/", H1).status_code == 201 and post(f"/api/queues/services/{lib}/call-next/", HAD).status_code == 200, "admin operates Library queue")
ok(post(f"/api/queues/services/{lib}/call-next/", HA).status_code == 403, "account staff cannot operate Library")
hist = c.get("/api/queues/tokens/mine/", **H1).json()["history"]; ok(any(h["label"] == "A1" and h["feedback_rating"] == 5 for h in hist), "history shows past visit with rating")
print("\nALL QUEUE CHECKS PASSED")
