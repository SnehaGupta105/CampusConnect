import os, sys, io, django
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.dev")
django.setup()
from django.conf import settings
if "sqlite" not in settings.DATABASES["default"]["ENGINE"]:
    raise SystemExit("Refusing to run: this script creates users and data. Point DB_ENGINE at a throwaway SQLite file first (see TESTING.md).")
settings.EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"

from datetime import timedelta
from unittest import mock
from django.core import mail
from django.core.management import call_command
from django.test import Client
from django.utils import timezone
from apps.accounts.models import User, Profile, Role
from apps.campuses.models import College, Department, Hostel, Room
from apps.notifications.models import Notification

c = Client(); J = "application/json"
bbdu, nitm = College.objects.get(code="BBDU"), College.objects.get(code="NITM")
cse, ece = Department.objects.get(college=bbdu, code="CSE"), Department.objects.get(college=bbdu, code="ECE")
nd = Department.objects.filter(college=nitm).first()
hA = Hostel.objects.create(college=bbdu, name="Boys Hostel A", hostel_type="boys"); rA = Room.objects.create(hostel=hA, room_number="1")
now = timezone.now(); iso = lambda d: d.isoformat(); n = [0]

def mk(email, role, dept=cse, college=bbdu, hostel=None):
    n[0] += 1
    u = User.objects.create_user(email=email, password="Str0ng!Pass")
    Profile.objects.create(user=u, full_name=email.split("@")[0].title(), phone="+919000000000", role=Role.objects.get(name=role), college=college,
        department=dept, id_number=f"NT{n[0]}", is_hostel_resident=bool(hostel), hostel=hostel, room=rA if hostel else None, verification_status="approved")
    r = c.post("/api/auth/login/", data={"email": email, "password": "Str0ng!Pass"}, content_type=J)
    return u, {"HTTP_AUTHORIZATION": "Bearer " + r.json()["access"]}

stu, S = mk("stu@x.com", "student", cse, hostel=hA); stu2, S2 = mk("stu2@x.com", "student", ece); fin, FIN = mk("fin@x.com", "student", cse)
stu3, S3 = mk("stu3@x.com", "student", cse); stu4, S4 = mk("stu4@x.com", "student", cse)
tp, TP = mk("tp@x.com", "tp_cell", None); adm, ADM = mk("adm@x.com", "admin", None); hst, HST = mk("hst@x.com", "hostel_staff", None)
mst, MST = mk("mst@x.com", "mess_staff", None); maint, MAINT = mk("maint@x.com", "maintenance_staff", None); acct, ACCT = mk("acct@x.com", "account_office", None)
out, OUT = mk("out@x.com", "student", nd, nitm)

def ok(cond, msg): assert cond, msg; print("ok  -", msg)
def post(path, H, data=None): return c.post(path, data=data if data is not None else {}, content_type=J, **H)
def get(path, H, **kw): return c.get(path, **H, **kw)
def notes(H, q=""): r = get("/api/notifications/" + q, H); j = r.json(); return j["results"] if isinstance(j, dict) else j
def titles(H): return [x["title"] for x in notes(H)]
def has(H, text, **kw):
    return next((x for x in notes(H) if text in x["title"] and all(x[k] == v for k, v in kw.items())), None)
def count(user): return Notification.objects.filter(user=user).count()

# ================================================================== complaints
print("\n== Complaint updates")
cid = post("/api/complaints/", S, {"title": "Broken fan in lab", "description": "fan is broken", "category": "electricity", "priority": "medium"}).json()["id"]
ok(count(stu) == 0, "filing your own complaint doesn't notify you")
post(f"/api/complaints/{cid}/assign/", MAINT, {"assigned_to": maint.id})
n1 = has(S, "is now Assigned"); ok(n1 and n1["link"] == f"/campus-fix/{cid}" and n1["type"] == "complaint_update", "reporter hears the complaint was assigned (with a deep link)")
ok(not has(MAINT, "assigned to you"), "assigning to yourself doesn't notify you")
post(f"/api/complaints/{cid}/start/", MAINT); ok(has(S, "is now In Progress"), "…and when work starts")
post(f"/api/complaints/{cid}/resolve/", MAINT, {"note": "Replaced the capacitor."})
r = has(S, "is now Resolved"); ok(r and r["priority"] == "high" and "confirm" in r["body"].lower() and "capacitor" in r["body"], "resolved -> HIGH priority, asks you to confirm, includes the staff note")
post(f"/api/complaints/{cid}/verify/", S); ok(has(MAINT, "fixed — thanks"), "when the reporter confirms, the assignee is told")
cid2 = post("/api/complaints/", S, {"title": "Leaking tap", "description": "tap leaks", "category": "water", "priority": "medium"}).json()["id"]
post(f"/api/complaints/{cid2}/assign/", ADM, {"assigned_to": maint.id}); ok(has(MAINT, "New complaint assigned to you: Leaking tap"), "admin assigning staff notifies the assignee")
post(f"/api/complaints/{cid2}/start/", MAINT); post(f"/api/complaints/{cid2}/resolve/", MAINT); post(f"/api/complaints/{cid2}/reopen/", S, {"note": "Still dripping"})
ok(has(MAINT, "NOT fixed", priority="high"), "'not actually fixed' alerts the assignee at high priority")

# ================================================================== lost & found
print("\n== Lost & Found")
def item(kind, H, **kw):
    base = {"item_name": "x", "category": "accessories", "description": "", "location": "Library"}
    base.update({"lost": {"lost_at": iso(now - timedelta(hours=5))}, "found": {"found_at": iso(now - timedelta(hours=1))}}[kind]); base.update(kw)
    r = post(f"/api/lost-found/{kind}/", H, base); assert r.status_code == 201, r.content; return r.json()
lost = item("lost", S, item_name="Black wallet", description="Black leather wallet with ID card", location="Library main hall")
found = item("found", FIN, item_name="Black leather walet", description="purse with ID card near the library", location="Central library")
ok(has(S, "Possible match for your lost “Black wallet”", priority="high"), "the loser hears about a possible match (high)")
ok(has(FIN, "Someone may be looking for “Black leather walet”"), "…and so does the finder")
before = count(stu) + count(fin)
from apps.lost_found.models import LostItem, FoundItem
from apps.lost_found import services as lf
lf.match_lost_item(LostItem.objects.get(pk=lost["id"])); lf.match_found_item(FoundItem.objects.get(pk=found["id"]))
ok(count(stu) + count(fin) == before, "re-running the matcher never duplicates a notification (dedupe)")
cl = post("/api/lost-found/claims/", S, {"found_item": found["id"], "lost_item": lost["id"], "verification_answer": "Small tear near the coin pocket."}).json()["id"]
ok(has(FIN, "New claim on", priority="high"), "finder is told about a claim")
post(f"/api/lost-found/claims/{cl}/decide/", FIN, {"approve": True, "note": "match"}); ok(has(S, "was approved"), "claimant hears the decision")
post(f"/api/lost-found/claims/{cl}/complete/", FIN); ok(has(S, "Handover confirmed"), "…and the handover")
# claim-endpoint integrity (these checks used to be skipped: the view never called the service)
f2 = item("found", FIN, item_name="Green umbrella", category="other", description="Green umbrella", location="Gate")
ok(post("/api/lost-found/claims/", FIN, {"found_item": f2["id"], "verification_answer": "It is mine, I found it."}).status_code == 400, "you can't claim an item you found yourself")
ok(post("/api/lost-found/claims/", OUT, {"found_item": f2["id"], "verification_answer": "It is mine, honestly."}).status_code == 404, "other colleges can't claim this college's items")
ok(post("/api/lost-found/claims/", S2, {"found_item": f2["id"], "lost_item": lost["id"], "verification_answer": "It is mine, it is green."}).status_code == 400, "a claim can't be linked to someone else's lost report")
ok(post("/api/lost-found/claims/", S3, {"found_item": found["id"], "verification_answer": "Actually it is mine too."}).status_code == 400, "an item already handed over can't be claimed again")
c1 = post("/api/lost-found/claims/", S3, {"found_item": f2["id"], "verification_answer": "Green with a wooden handle."}); ok(c1.status_code == 201 and post("/api/lost-found/claims/", S3, {"found_item": f2["id"], "verification_answer": "Green with a wooden handle."}).status_code == 400, "a duplicate pending claim is refused")

# ================================================================== donations + food
print("\n== Donations and MealShare")
d = post("/api/donations/", S2, {"title": "CSE textbooks", "category": "books", "condition": "good", "quantity": 1, "pickup_location": "B"}).json()["id"]
dr = post("/api/donations/requests/", S3, {"donation": d, "message": "please"}).json()["id"]
ok(has(S2, "New request for “CSE textbooks”"), "donor is told someone requested their item")
post(f"/api/donations/requests/{dr}/approve/", S2); ok(has(S3, "was approved", priority="high"), "requester hears it was approved")
post(f"/api/donations/requests/{dr}/complete/", S2); ok(has(S3, "marked as collected"), "…and collected")
d2 = post("/api/donations/", S2, {"title": "Lamp", "category": "furniture", "condition": "good", "quantity": 1, "pickup_location": "B"}).json()["id"]
dr2 = post("/api/donations/requests/", S4, {"donation": d2}).json()["id"]; post(f"/api/donations/requests/{dr2}/reject/", S2); ok(has(S4, "was declined"), "a declined request is reported")
fs = post("/api/mealshare/", FIN, {"title": "Biryani", "source": "hostel_mess", "food_type": "veg", "quantity_servings": 10, "pickup_location": "Mess", "consume_before": iso(now + timedelta(hours=3))}).json()["id"]
fr = post("/api/mealshare/requests/", S3, {"food_share": fs}).json()["id"]
ok(has(FIN, "New request for “Biryani”"), "food sharer is told about a request"); post(f"/api/mealshare/requests/{fr}/approve/", FIN); ok(has(S3, "“Biryani” was approved"), "…and the requester hears the answer")

# ================================================================== blood
print("\n== Blood requests")
don_ok, D_OK = mk("don1@x.com", "student", cse); don_off, D_OFF = mk("don2@x.com", "student", cse); don_bad, D_BAD = mk("don3@x.com", "student", cse); don_far, D_FAR = mk("don4@x.com", "student", nd, nitm)
for H, grp, avail in ((D_OK, "O-", True), (D_OFF, "O-", False), (D_BAD, "B-", True), (D_FAR, "O-", True)):
    post("/api/blood/donors/me/", H, {"blood_group": grp, "is_available": avail})
br = post("/api/blood/requests/", S, {"blood_group_needed": "A+", "units_needed": 2, "hospital": "Health Center", "urgency": "emergency"}).json()["id"]
e = has(D_OK, "EMERGENCY: A+ blood needed"); ok(e and e["priority"] == "urgent" and e["type"] == "blood_emergency" and e["link"] == f"/blood/{br}", "emergency request alerts a compatible, available donor (urgent)")
ok(not has(D_OFF, "A+ blood") and not has(D_BAD, "A+ blood") and not has(D_FAR, "A+ blood") and not has(S, "A+ blood"), "unavailable, incompatible, other-college donors and the requester are NOT alerted")
post("/api/blood/requests/", S2, {"blood_group_needed": "A+", "units_needed": 1, "urgency": "urgent"}); ok(has(D_OK, "Urgent: A+ blood", priority="high"), "'urgent' alerts at high priority")
before = count(don_ok); post("/api/blood/requests/", S2, {"blood_group_needed": "A+", "units_needed": 1, "urgency": "normal"}); ok(count(don_ok) == before, "a routine request does not interrupt donors")
post(f"/api/blood/requests/{br}/respond/", D_OK); ok(has(S, "A donor can help with your A+ request"), "requester hears when a donor responds")
resp_id = get(f"/api/blood/requests/{br}/responses/", S).json()[0]["id"]; post(f"/api/blood/requests/{br}/confirm_response/", S, {"response_id": resp_id}); ok(has(D_OK, "offer to donate was confirmed"), "donor hears they were confirmed")
ok("phone" not in (e["body"] + e["title"]).lower(), "the alert reveals no personal details (contact stays opt-in)")

# ================================================================== queue
print("\n== Queue turns")
from apps.queues.models import QueueService
acc = QueueService.objects.get(college=bbdu, name="Account Office").id
toks = [post(f"/api/queues/services/{acc}/join/", H).json() for H in (S, S2, S3, S4)]
post(f"/api/queues/services/{acc}/call-next/", ACCT)
t = has(S, "It's your turn at Account Office"); ok(t and t["priority"] == "urgent" and "A1" in t["body"], "the person called gets an URGENT 'your turn' notification")
ok(has(S2, "Almost your turn", priority="high") and has(S3, "Almost your turn") and not has(S4, "Almost your turn"), "the next two in line get 'almost your turn' (not the third)")
post(f"/api/queues/tokens/{toks[0]['id']}/skip/", ACCT); ok(has(S, "You were skipped"), "a skipped person is told")
post(f"/api/queues/services/{acc}/call-next/", ACCT); post(f"/api/queues/tokens/{toks[1]['id']}/complete/", ACCT)
post(f"/api/queues/tokens/{toks[0]['id']}/recall/", ACCT); ok(has(S, "You've been recalled", priority="urgent"), "a recalled person is called back urgently")

# ================================================================== announcements
print("\n== Announcements")
body = lambda **k: {"title": "Notice", "body": "Some text here for people.", "type": "general", **k}
post("/api/announcements/", ADM, body(title="CSE only notice", target_departments=[cse.id]))
ok(has(S, "General: CSE only notice") and has(FIN, "General: CSE only notice") and not has(S2, "CSE only notice"), "targeted announcement notifies exactly its audience (CSE, not ECE)")
ok(not has(ADM, "CSE only notice"), "the author isn't notified about their own post")
post("/api/announcements/", ADM, body(title="Fire drill", type="emergency")); ok(has(S, "Emergency: Fire drill", priority="urgent", type="emergency") and has(S2, "Fire drill"), "emergency reaches everyone, urgent")
post("/api/announcements/", HST, body(title="Water cut", type="hostel")); ok(has(S, "Hostel: Water cut", type="hostel_notice") and not has(S2, "Water cut"), "hostel notices go to residents only")
post("/api/announcements/", MST, body(title="Menu change", type="mess")); ok(has(S, "Mess: Menu change", type="mess_update"), "mess announcements become 'mess update' notifications")
post("/api/announcements/", ADM, body(title="Pinned thing", is_pinned=True)); ok(has(S, "Pinned thing", priority="high"), "a pinned notice is high priority")
ok(not has(OUT, "Notice") and not has(OUT, "Fire drill"), "other colleges are never notified")

# ================================================================== events
print("\n== Events and reminders")
st = now + timedelta(days=3)
ev = post("/api/events/", TP, {"title": "Hack Night", "type": "hackathon", "venue": "Lab", "starts_at": iso(st), "ends_at": iso(st + timedelta(hours=3)), "registration_required": True, "capacity": 1}).json()["id"]
post(f"/api/events/{ev}/register/", S); ok(has(S, "Registered for Hack Night"), "registration is confirmed")
post(f"/api/events/{ev}/register/", S2); ok(has(S2, "On the waitlist for Hack Night"), "waitlisting is confirmed")
post(f"/api/events/{ev}/unregister/", S); ok(has(S2, "A seat opened up", priority="high"), "waitlisted person is told when promoted (high)")
post(f"/api/events/{ev}/cancel/", TP); ok(has(S2, "Cancelled: Hack Night", priority="high"), "everyone registered hears the event was cancelled")
from apps.events.models import Event, EventRegistration
soon = Event.objects.create(college=bbdu, organizer=tp, title="Soon Seminar", venue="Hall", starts_at=now + timedelta(minutes=30), ends_at=now + timedelta(hours=2), type="seminar")
tomorrow = Event.objects.create(college=bbdu, organizer=tp, title="Tomorrow Talk", venue="Hall", starts_at=now + timedelta(hours=20), ends_at=now + timedelta(hours=22), type="seminar")
later = Event.objects.create(college=bbdu, organizer=tp, title="Next Week", venue="Hall", starts_at=now + timedelta(days=6), ends_at=now + timedelta(days=6, hours=2), type="seminar")
for e_ in (soon, tomorrow, later): EventRegistration.objects.create(event=e_, user=stu3, status="registered", joined_at=now)
EventRegistration.objects.create(event=soon, user=stu4, status="waitlisted", joined_at=now)
get("/api/notifications/unread-count/", S3); get("/api/notifications/unread-count/", S3)
r1 = has(S3, "Starting within the hour: Soon Seminar"); r2 = has(S3, "Starting tomorrow: Tomorrow Talk")
ok(r1 and r1["priority"] == "high" and r2 and r2["priority"] == "normal", "reminders appear on their own (1 hour = high, 24 hours = normal) — no scheduler needed")
ok(sum("Soon Seminar" in x for x in titles(S3)) == 1 and not has(S3, "Next Week"), "…exactly once, and not for events more than a day away")
ok(not has(S4, "Soon Seminar"), "waitlisted people don't get a reminder for a seat they don't have")
before = count(stu3); call_command("send_event_reminders", stdout=io.StringIO()); ok(count(stu3) == before, "the cron command is idempotent")

# ================================================================== hostel / mess / support / accounts
print("\n== Hostel, mess, support, accounts")
lv = post("/api/hostel/leave/", S, {"leave_type": "outing", "from_at": iso(now + timedelta(days=1)), "to_at": iso(now + timedelta(days=1, hours=5)), "destination": "Mall", "reason": "Shopping"}).json()["id"]
ok(has(HST, "New leave request from Stu"), "wardens are told of a new leave request"); post(f"/api/hostel/leave/{lv}/decide/", HST, {"approve": True}); ok(has(S, "Your leave request was approved", priority="high"), "student hears the decision")
rq = post("/api/hostel/room-requests/", S, {"request_type": "key", "description": "Lost my room key please replace"}).json()["id"]
ok(has(HST, "New room request from Stu"), "…and of a new room request"); post(f"/api/hostel/room-requests/{rq}/decide/", HST, {"status": "approved", "response": "Collect it"}); ok(has(S, "Your room request was approved"), "room decision delivered")
mc = post("/api/mess/feedback/", S, {"kind": "complaint", "category": "hygiene", "comment": "Found a hair in the dal today."}).json()["id"]
post(f"/api/mess/feedback/{mc}/respond/", MST, {"status": "resolved", "response": "Hairnets now mandatory"}); ok(has(S, "The mess responded to your complaint"), "mess response delivered")
sp = post("/api/accessbridge/support/", S2, {"category": "fees", "subject": "Fee installment", "message": "I cannot pay this term fully.", "is_anonymous": True}).json()["id"]
sn = has(ACCT, "New Fees & Scholarships support request"); ok(sn and "stu2" not in (sn["body"] + sn["title"]).lower(), "the responsible office is notified of a support request — WITHOUT saying who sent an anonymous one")
post(f"/api/accessbridge/support/{sp}/respond/", ACCT, {"response": "Please visit us with your fee receipt.", "status": "resolved"}); ok(has(S2, "Reply to your support request: Fee installment", priority="high"), "the sender hears the reply (privately)")
fac_reg = c.post("/api/auth/register/", data={"full_name": "Dr Fac", "email": "newfac@x.com", "phone": "+919876543210", "password": "Str0ng!Pass", "confirm_password": "Str0ng!Pass", "college": bbdu.id,
    "department": cse.id, "id_number": "FACNEW1", "is_hostel_resident": False, "account_type": "faculty"}, content_type=J)
ok(fac_reg.status_code == 201 and has(ADM, "New Faculty account awaiting verification", type="admin_task"), "administrators are told a staff account needs verification")
pid = Profile.objects.get(user__email="newfac@x.com").id; post(f"/api/accounts/verify/{pid}/", ADM, {"action": "approve"})
fac_note = Notification.objects.filter(user__email="newfac@x.com", type="account").first(); ok(fac_note and fac_note.title == "Your account has been approved", "…and the applicant gets an approval notification waiting when they first log in")

# ================================================================== API behaviour
print("\n== Notification centre API")
ok(c.get("/api/notifications/").status_code == 401, "login required")
lst = notes(S); ok(lst == sorted(lst, key=lambda x: x["created_at"], reverse=True), "newest first")
ok(all(not x["is_read"] for x in notes(S, "?unread=1")) and len(notes(S, "?unread=1")) == len(lst), "unread filter")
ok({x["category"] for x in notes(S, "?category=safety")} == {"safety"} and notes(S, "?category=safety"), "category filter (safety = emergencies)")
ok(all(x["priority"] == "urgent" for x in notes(S, "?priority=urgent")) and notes(S, "?priority=urgent"), "priority filter")
total = count(stu); uc = get("/api/notifications/unread-count/", S).json(); ok(uc["unread"] == total and 0 < uc["urgent"] <= uc["unread"], f"unread count with a high/urgent subtotal {uc}")
one = lst[0]["id"]; ok(post(f"/api/notifications/{one}/read/", S).json()["is_read"] is True and get("/api/notifications/unread-count/", S).json()["unread"] == total - 1, "mark one read")
ok(post(f"/api/notifications/{one}/read/", S2).status_code == 404 and c.delete(f"/api/notifications/{one}/", **S2).status_code == 404, "you can't read or delete someone else's notification")
ok(post("/api/notifications/read-all/", S).json()["unread"] == 0 and get("/api/notifications/unread-count/", S).json()["unread"] == 0, "mark all read")
ok(c.delete(f"/api/notifications/{one}/", **S).status_code == 204 and one not in [x["id"] for x in notes(S)], "dismiss (delete) one")

print("\n== Preferences, email, resilience")
ok(get("/api/notifications/preferences/", S2).json() == {"in_app_service": True, "in_app_campus": True, "email_service": False, "email_campus": False}, "defaults: in-app on, email off")
c.put("/api/notifications/preferences/", data={"in_app_service": False}, content_type=J, **S2)
b = count(stu2); cidm = post("/api/complaints/", S2, {"title": "Light out in room", "description": "light out", "category": "electricity", "priority": "low"}).json()["id"]
post(f"/api/complaints/{cidm}/assign/", MAINT, {"assigned_to": maint.id}); ok(count(stu2) == b, "muting 'my requests' stops those notifications")
post("/api/announcements/", ADM, body(title="Muted-person emergency", type="emergency")); ok(has(S2, "Muted-person emergency"), "…but emergencies can never be muted")
post("/api/announcements/", ADM, body(title="Campus news")); ok(has(S2, "Campus news"), "(campus notices still arrive: only the muted category stopped)")
c.put("/api/notifications/preferences/", data={"in_app_campus": False}, content_type=J, **S2); post("/api/announcements/", ADM, body(title="Second campus news")); ok(not has(S2, "Second campus news"), "muting campus news stops announcements")
mail.outbox.clear(); c.put("/api/notifications/preferences/", data={"email_service": True}, content_type=J, **S3)
cid3 = post("/api/complaints/", S3, {"title": "Door lock stuck", "description": "lock jams", "category": "hostel_maintenance", "priority": "medium"}).json()["id"]
post(f"/api/complaints/{cid3}/assign/", MAINT, {"assigned_to": maint.id})
ok(len(mail.outbox) == 1 and mail.outbox[0].subject.startswith("CampusConnect:") and mail.outbox[0].to == ["stu3@x.com"] and f"/campus-fix/{cid3}" in mail.outbox[0].body, "opted-in email is sent for a personal update, with a link")
c.put("/api/notifications/preferences/", data={"email_campus": True}, content_type=J, **S3); mail.outbox.clear(); post("/api/announcements/", ADM, body(title="Broadcast mail test")); ok(len(mail.outbox) == 0, "broadcasts never send email (needs a background worker — Phase 9)")
with mock.patch("apps.notifications.services.get_prefs", side_effect=RuntimeError("db down")):
    r = post(f"/api/complaints/{cid3}/start/", MAINT)
ok(r.status_code == 200 and r.json()["status"] == "in_progress", "a notification failure NEVER breaks the action that triggered it")
old = Notification.objects.create(user=stu, type="announcement", title="old read", is_read=True); Notification.objects.filter(pk=old.pk).update(created_at=now - timedelta(days=120))
oldu = Notification.objects.create(user=stu, type="announcement", title="old unread"); Notification.objects.filter(pk=oldu.pk).update(created_at=now - timedelta(days=120))
call_command("prune_notifications", stdout=io.StringIO()); ok(not Notification.objects.filter(pk=old.pk).exists() and Notification.objects.filter(pk=oldu.pk).exists(), "pruning deletes old READ notifications and keeps unread ones")
print("\nALL NOTIFICATION CHECKS PASSED")
