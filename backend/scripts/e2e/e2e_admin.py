import os, sys, io, csv, django
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.dev")
django.setup()
from django.conf import settings
if "sqlite" not in settings.DATABASES["default"]["ENGINE"]:
    raise SystemExit("Refusing to run: this script creates users and data. Point DB_ENGINE at a throwaway SQLite file first (see TESTING.md).")

from datetime import timedelta
from django.test import Client
from django.utils import timezone
from apps.accounts.models import User, Profile, Role, AuditLog
from apps.campuses.models import College, Department, Hostel, Room
from apps.complaints.models import Complaint
from apps.donations.models import Donation
from apps.blood.models import BloodRequest
from apps.lost_found.models import LostItem, FoundItem
from apps.mealshare.models import FoodShare, FoodRequest
from apps.queues.models import QueueService, QueueToken

c = Client(); J = "application/json"
bbdu, nitm = College.objects.get(code="BBDU"), College.objects.get(code="NITM")
cse = Department.objects.get(college=bbdu, code="CSE"); nd = Department.objects.filter(college=nitm).first()
hA = Hostel.objects.create(college=bbdu, name="Boys Hostel A", hostel_type="boys"); rA = Room.objects.create(hostel=hA, room_number="1")
now = timezone.now(); iso = lambda d: d.isoformat(); n = [0]

def mk(email, role, dept=cse, college=bbdu, hostel=None, status="approved", login=True, superuser=False):
    n[0] += 1
    u = User.objects.create_user(email=email, password="Str0ng!Pass", is_superuser=superuser, is_staff=superuser)
    Profile.objects.create(user=u, full_name=email.split("@")[0].title(), phone="+919000000000", role=Role.objects.get(name=role), college=college,
        department=dept, id_number=f"AD{n[0]}", is_hostel_resident=bool(hostel), hostel=hostel, room=rA if hostel else None, verification_status=status)
    if not login: return u, None
    r = c.post("/api/auth/login/", data={"email": email, "password": "Str0ng!Pass"}, content_type=J)
    return u, {"HTTP_AUTHORIZATION": "Bearer " + r.json()["access"], "_refresh": r.json()["refresh"]}

def H_(h): return {k: v for k, v in h.items() if not k.startswith("_")}
stu, S = mk("stu@x.com", "student", hostel=hA); stu2, S2 = mk("stu2@x.com", "student"); old, OLD = mk("old@x.com", "student")
fac_p, _ = mk("pendfac@x.com", "faculty", status="pending", login=False)
tp, TP = mk("tp@x.com", "tp_cell", None); adm, ADM = mk("adm@x.com", "admin", None); acct, ACCT = mk("acct@x.com", "account_office", None)
hst, HST = mk("hst@x.com", "hostel_staff", None); mst, MST = mk("mst@x.com", "mess_staff", None); maint, MAINT = mk("maint@x.com", "maintenance_staff", None)
out, OUT = mk("out@x.com", "student", nd, nitm); nadm, NADM = mk("nadm@x.com", "admin", None, nitm)
su, SU = mk("root@x.com", "student", cse, bbdu, superuser=True)
User.objects.filter(pk=old.pk).update(last_login=now - timedelta(days=45))

def ok(cond, msg): assert cond, msg; print("ok  -", msg)
def post(path, h, data=None): return c.post(path, data=data if data is not None else {}, content_type=J, **H_(h))
def get(path, h, **kw): return c.get(path, **H_(h), **kw)
def patch(path, h, data): return c.patch(path, data=data, content_type=J, **H_(h))
def rows(r): j = r.json(); return j["results"] if isinstance(j, dict) and "results" in j else j

# ================================================================== data to count
today_noon = now
for i in range(5): Complaint.objects.create(reporter=stu, college=bbdu, title=f"C{i}", description="x", category="water" if i < 3 else "wifi", building="Boys Hostel A")
Complaint.objects.filter(title__in=["C0", "C1"]).update(status="resolved", resolved_at=now)
Complaint.objects.create(reporter=out, college=nitm, title="OtherCollege", description="x", category="water")
for i in range(3): Donation.objects.create(donor=stu, college=bbdu, title=f"D{i}", category="books", pickup_location="x")
Donation.objects.filter(title="D0").update(status="collected", collected_at=now)
fs = FoodShare.objects.create(sharer=stu, college=bbdu, title="Food", food_type="veg", quantity_servings=12, pickup_location="x", consume_before=now + timedelta(hours=2))
FoodRequest.objects.create(food_share=fs, requester=stu2, status="completed")
BloodRequest.objects.create(requester=stu, college=bbdu, blood_group_needed="A+"); BloodRequest.objects.create(requester=stu, college=bbdu, blood_group_needed="O+", status="fulfilled")
for k in range(2): LostItem.objects.create(reporter=stu, college=bbdu, item_name=f"L{k}", category="bags", location="x", lost_at=now)
FoundItem.objects.create(finder=stu2, college=bbdu, item_name="F", category="bags", location="x", found_at=now)
acc = QueueService.objects.get(college=bbdu, name="Account Office")
for i, u in enumerate((stu, stu2, old)): QueueToken.objects.create(service=acc, user=u, queue_date=timezone.localdate(), number=i + 1, status="waiting")

# ================================================================== overview
print("\n== Overview (KPIs + chart data)")
ok(get("/api/analytics/overview/", S).status_code == 403 and get("/api/analytics/overview/", TP).status_code == 403, "students and non-admin staff are refused")
ok(c.get("/api/analytics/overview/").status_code == 401, "login required")
ov = get("/api/analytics/overview/", ADM).json(); K = {k["key"]: k for k in ov["kpis"]}
ok(set(K) == {"total_users", "active_users", "open_complaints", "resolved_complaints", "donation_items", "food_shared", "blood_requests", "lost_found", "active_queues", "pending_verifications"}, "all ten KPIs from the spec are present")
total = Profile.objects.filter(college=bbdu).count()
ok(K["total_users"]["value"] == total and K["total_users"]["value"] != Profile.objects.count(), "total users counts THIS college only")
ok(K["active_users"]["value"] == User.objects.filter(profile__college=bbdu, last_login__gte=now - timedelta(days=30)).count() and K["active_users"]["value"] < total, "active users = signed in within 30 days (the 45-day-old login and never-logged-in users are excluded)")
ok(K["open_complaints"]["value"] == 3 and K["resolved_complaints"]["value"] == 2, "open 3 / resolved 2 complaints")
ok(K["donation_items"]["value"] == 3 and "2 available" in K["donation_items"]["hint"], "donation items 3 (2 still available)")
ok(K["food_shared"]["value"] == 1 and "12 servings" in K["food_shared"]["hint"], "food shared: 1 pickup, 12 servings")
ok(K["blood_requests"]["value"] == 2 and "1 open" in K["blood_requests"]["hint"], "blood requests 2 (1 open)")
ok(K["lost_found"]["value"] == 3, "lost & found reports 3")
ok(K["active_queues"]["value"] == 1, "active queues: 1 office has people waiting")
ok(K["pending_verifications"]["value"] == 1 and K["pending_verifications"]["tone"] == "warn", "pending verifications: 1, flagged")
ch = ov["charts"]; ok(len(ch["complaint_trend"]) == 30 and ch["complaint_trend"][-1]["created"] == 5 and ch["complaint_trend"][-1]["resolved"] == 2 and ch["complaint_trend"][0]["created"] == 0, "complaint trend: 30 zero-filled days, today shows 5 created / 2 resolved")
ok(sum(x["count"] for x in ch["complaint_categories"]) == 5 and ch["complaint_categories"][0]["label"] == "Water", "category distribution (this college only, Water first)")
ok(sum(h["tokens"] for h in ch["queue_usage"]["by_hour"]) == 3 and ch["queue_usage"]["by_service"][0] == {"service": "Account Office", "tokens": 3} and len(ch["queue_usage"]["by_hour"]) == 24, "queue usage by hour (24 buckets) and by office")
ok(ch["donation_activity"][-1] == {"date": ch["donation_activity"][-1]["date"], "listed": 3, "collected": 1}, "donation activity: 3 listed, 1 collected today")
ok(ch["food_activity"][-1]["listed"] == 1 and ch["food_activity"][-1]["picked_up"] == 1 and sum(x["registrations"] for x in ch["signups"]) > 0, "food activity and sign-ups series")
ok(len(get("/api/analytics/overview/?days=7", ADM).json()["charts"]["complaint_trend"]) == 7 and len(get("/api/analytics/overview/?days=9999", ADM).json()["charts"]["complaint_trend"]) == 180, "days parameter clamped to 7–180")
ok(get("/api/analytics/overview/?days=abc", ADM).status_code == 400, "bad days rejected")
nk = {k["key"]: k["value"] for k in get("/api/analytics/overview/", NADM).json()["kpis"]}; ok(nk["open_complaints"] == 1 and nk["total_users"] == Profile.objects.filter(college=nitm).count(), "another college's admin sees only their own numbers")

# ================================================================== users
print("\n== User management")
ul = get("/api/analytics/users/", ADM); ok(ul.status_code == 200 and ul.json()["count"] == total, "admin lists this college's users")
ok(all("password" not in r and "phone" not in r for r in rows(ul)) and "out@x.com" not in str(ul.json()), "no password/phone exposed, no other-college users")
ok([r["email"] for r in rows(get("/api/analytics/users/?search=pendfac", ADM))] == ["pendfac@x.com"], "search by name/email/ID")
ok({r["role"] for r in rows(get("/api/analytics/users/?role=faculty", ADM))} == {"faculty"} and rows(get("/api/analytics/users/?status=pending", ADM))[0]["verification_status"] == "pending", "filter by role and verification status")
ok(all(r["is_active"] for r in rows(get("/api/analytics/users/?active=1", ADM))) and get("/api/analytics/users/", S).status_code == 403, "active filter; students refused")
tid = stu2.id
ok(post(f"/api/analytics/users/{stu2.id}/deactivate/", ADM, {"reason": "left college"}).json()["is_active"] is False, "admin deactivates an account")
ok(c.get("/api/profile/me/", **H_(S2)).status_code == 401, "…their existing access token stops working immediately")
ok(c.post("/api/auth/refresh/", data={"refresh": S2["_refresh"]}, content_type=J).status_code == 401, "…and their refresh token is blacklisted (signed out everywhere)")
ok(c.post("/api/auth/login/", data={"email": "stu2@x.com", "password": "Str0ng!Pass"}, content_type=J).status_code in (400, 401), "…and they can't log in again")
ok(post(f"/api/analytics/users/{stu2.id}/deactivate/", ADM).status_code == 400, "deactivating twice is refused")
ok(post(f"/api/analytics/users/{stu2.id}/reactivate/", ADM).json()["is_active"] is True and c.post("/api/auth/login/", data={"email": "stu2@x.com", "password": "Str0ng!Pass"}, content_type=J).status_code == 200, "reactivation restores login")
ok(post(f"/api/analytics/users/{adm.id}/deactivate/", ADM).status_code == 400, "you can't deactivate yourself")
ok(post(f"/api/analytics/users/{out.id}/deactivate/", ADM).status_code == 404, "you can't touch another college's users (404)")
ok(post(f"/api/analytics/users/{su.id}/deactivate/", ADM).status_code == 400, "platform superusers are protected")
ok(post(f"/api/analytics/users/{adm.id}/deactivate/", SU).status_code == 400, "the last active administrator can't be deactivated")
ok(post(f"/api/analytics/users/{stu.id}/deactivate/", S).status_code == 403, "students can't deactivate anyone")

# ================================================================== audit log
print("\n== Audit log")
from apps.announcements.models import Announcement
ann = post("/api/announcements/", ADM, {"title": "Temp notice", "body": "Some body text here.", "type": "general"}).json()["id"]; post(f"/api/announcements/{ann}/deactivate/", ADM)
ev = post("/api/events/", TP, {"title": "Fest", "type": "event", "venue": "Hall", "starts_at": iso(now + timedelta(days=2)), "ends_at": iso(now + timedelta(days=2, hours=2)), "registration_required": False}).json()["id"]; post(f"/api/events/{ev}/cancel/", TP)
post(f"/api/queues/services/{acc.id}/pause/", ACCT); post(f"/api/queues/services/{acc.id}/resume/", ACCT)
al = rows(get("/api/analytics/audit-logs/", ADM)); acts = {a["action"] for a in al}
ok({"user_deactivated", "user_reactivated", "announcement_removed", "event_cancelled", "queue_paused", "queue_resumed"} <= acts, f"admin actions are recorded: {sorted(acts & {'user_deactivated','user_reactivated','announcement_removed','event_cancelled','queue_paused','queue_resumed'})}")
d = next(a for a in al if a["action"] == "user_deactivated"); ok(d["actor_email"] == "adm@x.com" and d["target_description"] == "stu2@x.com" and d["metadata"]["reason"] == "left college", "entry names who did what to whom, with the reason")
ok(al == sorted(al, key=lambda a: a["created_at"], reverse=True), "newest first")
ok(all("deactivated" in a["action"] for a in rows(get("/api/analytics/audit-logs/?action=deactivated", ADM))) and rows(get("/api/analytics/audit-logs/?q=stu2@x.com", ADM)), "filter by action and search by person")
ok(rows(get(f"/api/analytics/audit-logs/?from={timezone.localdate()}", ADM)) and not rows(get("/api/analytics/audit-logs/?to=2020-01-01", ADM)), "date-range filter")
ok(get("/api/analytics/audit-logs/?from=nope", ADM).status_code == 400, "bad date rejected")
ok(rows(get("/api/analytics/audit-logs/", NADM)) == [] and get("/api/analytics/audit-logs/", S).status_code == 403, "another college's admin sees none of it; students refused")

# ================================================================== reports
print("\n== CSV reports")
Complaint.objects.create(reporter=stu, college=bbdu, title='=HYPERLINK("http://evil","click")', description="+cmd|' /C calc'!A0", category="other")
def report(kind, h=ADM, q=""): return get(f"/api/analytics/reports/{kind}/{q}", h)
def table(resp): return list(csv.reader(io.StringIO(resp.content.decode("utf-8-sig"))))
for kind in ("complaints", "users", "donations", "food_waste", "queue_tokens", "lost_found"):
    r = report(kind); ok(r.status_code == 200 and r["Content-Type"].startswith("text/csv") and r.content.startswith(b"\xef\xbb\xbf") and "attachment" in r["Content-Disposition"], f"{kind}: CSV download (UTF-8 with BOM for Excel)")
t = table(report("complaints")); titles = [row[5] for row in t[1:]]
ok(len(t) - 1 == 6 and all(not x.startswith("=") for x in titles) and "'=HYPERLINK" in titles[0] + titles[-1] + "".join(titles), "complaints CSV: 6 rows, and a formula in a title is neutralised (spreadsheet injection)")
ok(any(row[6].startswith("'+cmd") for row in t[1:]), "…also for descriptions starting with +")
ok("OtherCollege" not in report("complaints").content.decode(), "reports never include another college's data")
ut = table(report("users")); ok(len(ut) - 1 == total and "Phone" not in ut[0] and "out@x.com" not in report("users").content.decode(), "users CSV: this college only, no phone numbers")
ok(len(table(report("complaints", q="?from=2020-01-01&to=2020-12-31"))) == 1, "date range narrows a report (header only when nothing matches)")
ok(report("secrets").status_code == 400 and report("complaints", S).status_code == 403 and report("complaints", q="?from=bad").status_code == 400, "unknown report / student / bad date are refused")
le = [a for a in rows(get("/api/analytics/audit-logs/?action=report_exported", ADM))]; ok(len(le) >= 7 and any(a["target_description"] == "complaints" and a["metadata"]["rows"] == 6 for a in le), "every export is audit-logged with its row count")

# ================================================================== manage
print("\n== Manage departments, hostels, queues, college")
M = "/api/analytics/manage"
ok(get(f"{M}/departments/", S).status_code == 403, "students refused")
dp = post(f"{M}/departments/", ADM, {"name": "Biotech", "code": "bt"}); ok(dp.status_code == 201 and dp.json()["code"] == "BT", "create department (code upper-cased)")
ok(post(f"{M}/departments/", ADM, {"name": "Other Biotech", "code": "BT"}).status_code == 400, "duplicate code refused")
ok(post(f"{M}/departments/", NADM, {"name": "Biotech", "code": "BT"}).status_code == 201, "…but the same code is fine in another college")
did = dp.json()["id"]; ok(patch(f"{M}/departments/{did}/", ADM, {"name": "Biotechnology"}).json()["name"] == "Biotechnology", "rename")
ok(patch(f"{M}/departments/{did}/", ADM, {"is_active": False}).json()["is_active"] is False and "Biotechnology" not in str(c.get("/api/campuses/departments/?college=%d" % bbdu.id).json()), "deactivated departments disappear from the registration form")
ok(c.delete(f"{M}/departments/{cse.id}/", **H_(ADM)).status_code == 400, "a department with people can't be deleted (deactivate instead)")
ok(c.delete(f"{M}/departments/{did}/", **H_(ADM)).status_code == 204, "an empty one can")
ok(get(f"{M}/departments/", ADM).json() and all(x["id"] != Department.objects.filter(college=nitm).first().id for x in get(f"{M}/departments/", ADM).json()), "only this college's departments are listed")
ok(c.delete(f"{M}/departments/{nd.id}/", **H_(ADM)).status_code == 404, "another college's department can't be touched")

hs = post(f"{M}/hostels/", ADM, {"name": "Girls Hostel B", "hostel_type": "girls", "warden_name": "Ms Rao", "warden_contact": "+919111111111"}); ok(hs.status_code == 201, "create hostel with warden details")
ok(post(f"{M}/hostels/", ADM, {"name": "girls hostel b", "hostel_type": "girls"}).status_code == 400, "duplicate name (case-insensitive) refused")
hid = hs.json()["id"]; rr = post(f"{M}/hostels/{hid}/rooms/", ADM, {"rooms": ["101", "102", " 103 ", "101", ""]}); ok(rr.status_code == 201 and rr.json()["added"] == 3 and rr.json()["total"] == 3, "bulk-add rooms (duplicates and blanks ignored)")
ok(post(f"{M}/hostels/{hid}/rooms/", ADM, {"rooms": ["101", "104"]}).json() == {"added": 1, "skipped_existing": 1, "total": 4}, "adding again skips existing rooms")
ok(len(get(f"{M}/hostels/{hid}/rooms/", ADM).json()) == 4 and "Girls Hostel B" in str(c.get("/api/campuses/hostels/?college=%d" % bbdu.id).json()), "rooms and the hostel are available to the registration form")
ok(patch(f"{M}/hostels/{hid}/", ADM, {"warden_name": "Ms Iyer"}).json()["warden_name"] == "Ms Iyer", "edit warden")
ok(c.delete(f"{M}/hostels/{hA.id}/", **H_(ADM)).status_code == 400, "a hostel with residents can't be deleted")
ok(c.delete(f"{M}/hostels/{hid}/", **H_(ADM)).status_code == 204, "an empty one can")

qs = post(f"{M}/queues/", ADM, {"name": "Exam Cell", "prefix": "e", "description": "Exam paperwork", "staff_role": "faculty", "default_service_minutes": 8}); ok(qs.status_code == 201 and qs.json()["prefix"] == "E", "create queue (prefix upper-cased)")
ok(post(f"{M}/queues/", ADM, {"name": "Bad Role", "prefix": "B", "staff_role": "wizard"}).status_code == 400 and post(f"{M}/queues/", ADM, {"name": "exam cell", "prefix": "X"}).status_code == 400, "unknown role / duplicate name refused")
ok("Exam Cell" in [s["name"] for s in c.get("/api/queues/services/", **H_(S)).json()], "a new queue immediately appears for students")
qid = qs.json()["id"]; patch(f"{M}/queues/{qid}/", ADM, {"is_active": False}); ok("Exam Cell" not in [s["name"] for s in c.get("/api/queues/services/", **H_(S)).json()], "deactivating hides it")
ok(c.delete(f"{M}/queues/{acc.id}/", **H_(ADM)).status_code == 400 and c.delete(f"{M}/queues/{qid}/", **H_(ADM)).status_code == 204, "a queue with history can't be deleted; a fresh one can")
cl = get(f"{M}/college/", ADM).json(); ok(cl["code"] == "BBDU", "college details")
cp = patch(f"{M}/college/", ADM, {"name": "BBD University (Lucknow)", "code": "HACKED", "contact_email": "office@bbd.example"}).json(); ok(cp["name"] == "BBD University (Lucknow)" and cp["code"] == "BBDU", "edit college (the code can't be changed)")
acts = {a["action"] for a in rows(get("/api/analytics/audit-logs/", ADM))}; ok({"department_created", "department_updated", "department_deleted", "hostel_created", "rooms_added", "queue_created", "college_updated"} <= acts, "every management change is audit-logged")

# ================================================================== personal dashboard
print("\n== Real dashboards")
ok(c.get("/api/analytics/dashboard/").status_code == 401, "login required")
cid = Complaint.objects.filter(title="C3").first()
EventRegistrationModel = __import__("apps.events.models", fromlist=["Event", "EventRegistration"])
e1 = EventRegistrationModel.Event.objects.create(college=bbdu, organizer=tp, title="Hack Day", venue="Lab", starts_at=now + timedelta(days=2), ends_at=now + timedelta(days=2, hours=3), type="hackathon")
EventRegistrationModel.EventRegistration.objects.create(event=e1, user=stu, status="registered", joined_at=now)
e2 = EventRegistrationModel.Event.objects.create(college=bbdu, organizer=tp, title="Open Seminar", venue="Hall", starts_at=now + timedelta(days=3), ends_at=now + timedelta(days=3, hours=1), type="seminar")
post("/api/blood/donors/me/", S, {"blood_group": "O-", "is_available": True})
da = get("/api/analytics/dashboard/", S).json(); kinds = [a["kind"] for a in da["activity"]]
ok(kinds[0] == "queue" and {"complaint", "lost", "event"} <= set(kinds), f"my activity is real and led by my live queue token: {kinds}")
ok("1 ahead" in da["activity"][0]["status"] or "ahead" in da["activity"][0]["status"] and "Account Office" in da["activity"][0]["label"], "…with my position in the queue")
sug = " | ".join(s["text"] for s in da["suggestions"])
ok("Account Office currently has an estimated" in sug, "suggestion: the shortest queue right now (computed from live tokens)")
ok("Your hostel has 5 unresolved" in sug or "Your hostel has 3 unresolved" in sug, "suggestion: unresolved issues in MY hostel (matched on building name)")
sug2 = " | ".join(x["text"] for x in get("/api/analytics/dashboard/", S2).json()["suggestions"])
ok("2 books are available in the Donation Hub" in sug2 and "books are available" not in sug, "suggestion: real count of OTHER people's available books (your own listings aren't suggested back to you)")
ok("“Open Seminar” starts" in sug or "Open Seminar" in sug, "suggestion: an upcoming event I haven't registered for")
ok(da["stats"] == {}, "a student gets no staff statistics")
ok(get("/api/analytics/dashboard/", ACCT).json()["stats"]["queue_overview"]["Waiting now"] == 3, "Account Office staff: waiting count matches the real queue")
Hs = get("/api/analytics/dashboard/", HST).json()["stats"]; ok("hostel_overview" in Hs and Hs["hostel_overview"]["Pending leave"] == 0 and "assigned_issues" in Hs, "hostel staff: hostel + assigned-issue stats")
ok("mess_overview" in get("/api/analytics/dashboard/", MST).json()["stats"], "mess staff: mess stats")
Ms = get("/api/analytics/dashboard/", MAINT).json()["stats"]; ok(set(Ms) == {"assigned_issues"} and Ms["assigned_issues"]["Unassigned in college"] == 4, "maintenance staff: assigned issues (4 unassigned in the college)")
Ts = get("/api/analytics/dashboard/", TP).json()["stats"]; ok(set(Ts) == {"placement_pipeline", "queue_overview"}, "T&P: placement pipeline, plus stats for the T&P queue they operate")
As = get("/api/analytics/dashboard/", ADM).json()["stats"]; ok(As["platform_overview"]["Pending verifications"] == 1 and "hostel_overview" in As and "mess_overview" in As, "admin: platform overview plus hostel & mess")
ok(get("/api/analytics/dashboard/", OUT).json()["activity"] == [] or all("Account" not in a["label"] for a in get("/api/analytics/dashboard/", OUT).json()["activity"]), "other colleges' data never leaks in")
print("\nALL ADMIN CHECKS PASSED")
