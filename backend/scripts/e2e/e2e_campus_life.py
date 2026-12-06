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
from apps.campuses.models import College, Department, Hostel, Room

c = Client(); J = "application/json"
bbdu = College.objects.get(code="BBDU"); nitm = College.objects.get(code="NITM")
cse = Department.objects.get(college=bbdu, code="CSE"); ece = Department.objects.get(college=bbdu, code="ECE")
nitm_dept = Department.objects.filter(college=nitm).first()
hA = Hostel.objects.create(college=bbdu, name="Boys Hostel A", hostel_type="boys", warden_name="Mr. Verma", warden_contact="+919111111111")
hB = Hostel.objects.create(college=bbdu, name="Girls Hostel B", hostel_type="girls")
rA = Room.objects.create(hostel=hA, room_number="101")
now = timezone.now(); iso = lambda dt: dt.isoformat()
n = [0]

def mk(email, role, dept=cse, college=bbdu, hostel=None, room=None):
    n[0] += 1
    u = User.objects.create_user(email=email, password="Str0ng!Pass")
    Profile.objects.create(user=u, full_name=email.split("@")[0].title(), phone="+919000000000", role=Role.objects.get(name=role),
        college=college, department=dept, id_number=f"CL{n[0]}", is_hostel_resident=bool(hostel), hostel=hostel, room=room, verification_status="approved")
    r = c.post("/api/auth/login/", data={"email": email, "password": "Str0ng!Pass"}, content_type=J)
    return u, {"HTTP_AUTHORIZATION": "Bearer " + r.json()["access"]}

resA, RA = mk("resa@x.com", "student", cse, hostel=hA, room=rA)          # CSE, lives in Hostel A
resB, RB = mk("resb@x.com", "student", ece, hostel=hB)                   # ECE, lives in Hostel B
cseN, CN = mk("csenon@x.com", "student", cse)                            # CSE, day scholar
eceN, EN = mk("ecenon@x.com", "student", ece)                            # ECE, day scholar
fac, FAC = mk("fac@x.com", "faculty", cse); tp, TP = mk("tp@x.com", "tp_cell", None)
adm, ADM = mk("adm@x.com", "admin", None); hst, HST = mk("hst@x.com", "hostel_staff", None); mst, MST = mk("mst@x.com", "mess_staff", None)
out, OUT = mk("out@x.com", "student", nitm_dept, nitm)
NON_ADMIN = [resA, resB, cseN, eceN, fac, tp, hst, mst]

def ok(cond, msg): assert cond, msg; print("ok  -", msg)
def post(path, H, data=None): return c.post(path, data=data if data is not None else {}, content_type=J, **H)
def get(path, H): return c.get(path, **H)
def put(path, H, data): return c.put(path, data=data, content_type=J, **H)
def results(r): j = r.json(); return j["results"] if isinstance(j, dict) and "results" in j else j
def titles(H, q=""): return {a["title"] for a in results(get("/api/announcements/" + q, H))}

# =============================================================== ANNOUNCEMENTS
print("\n== Announcements")
types = lambda H: {t["value"] for t in get("/api/announcements/post-types/", H).json()}
ok(types(RA) == set(), "students may post nothing")
ok({"academic", "department", "events"} <= types(FAC) and not ({"general", "emergency", "placement"} & types(FAC)), "faculty: academic/department/events only")
ok(types(TP) == {"placement", "events"}, "T&P: placement + events"); ok(len(types(ADM)) == 8, "admin may post all 8 types")
body = lambda **k: {"title": "Notice title", "body": "Some body text for the notice.", "type": "general", **k}
ok(post("/api/announcements/", RA, body()).status_code == 403, "student cannot post")
ok(post("/api/announcements/", FAC, body()).status_code == 403, "faculty cannot post 'general'")
ok(post("/api/announcements/", ADM, body(expires_at=iso(now - timedelta(hours=1)))).status_code == 400, "past expiry rejected")

r = post("/api/announcements/", FAC, body(title="CSE lab schedule", type="academic", target_departments=[ece.id]))
ok(r.status_code == 201 and r.json()["departments"] == [cse.name], "faculty targeting ECE is forced to their own department (CSE)")
ok("CSE lab schedule" in titles(RA) and "CSE lab schedule" in titles(CN) and "CSE lab schedule" not in titles(EN) and "CSE lab schedule" not in titles(RB), "academic notice reaches CSE only")
ok("CSE lab schedule" not in titles(OUT), "other college never sees it")

post("/api/announcements/", ADM, body(title="Holiday on Friday"))
ok(all("Holiday on Friday" in titles(H) for H in (RA, RB, CN, EN, FAC, TP)) and "Holiday on Friday" not in titles(OUT), "general notice reaches the whole college only")

r = post("/api/announcements/", HST, body(title="Water cut tomorrow", type="hostel", hostel_scope="any"))
ok(r.json()["hostel_scope"] == "residents", "hostel notices are forced to residents-only")
ok("Water cut tomorrow" in titles(RA) and "Water cut tomorrow" in titles(RB) and "Water cut tomorrow" not in titles(CN), "residents see hostel notice, day scholars don't")
ok("Water cut tomorrow" in titles(HST), "author always sees their own notice")
post("/api/announcements/", HST, body(title="Hostel A only", type="hostel", target_hostels=[hA.id]))
ok("Hostel A only" in titles(RA) and "Hostel A only" not in titles(RB), "notice aimed at Hostel A skips Hostel B")
ok(post("/api/announcements/", HST, body(title="Cross college", type="hostel", target_hostels=[Hostel.objects.create(college=nitm, name="Other").id])).status_code == 400, "can't target another college's hostel")

post("/api/announcements/", ADM, body(title="Faculty meeting", target_roles=["faculty"]))
ok("Faculty meeting" in titles(FAC) and "Faculty meeting" not in titles(RA), "role-targeted notice reaches faculty only")

post("/api/announcements/", ADM, body(title="Day scholars: bus timing", hostel_scope="non_residents"))
ok("Day scholars: bus timing" in titles(CN) and "Day scholars: bus timing" not in titles(RA), "non-residents-only notice")

# emergency banner + read tracking
post("/api/announcements/", ADM, body(title="Fire drill at 3pm", type="emergency", is_pinned=True))
ok([a["title"] for a in get("/api/announcements/banner/", RA).json()] == ["Fire drill at 3pm"], "emergency shows in banner")
first = results(get("/api/announcements/?type=emergency", RA))[0]; ok(first["is_pinned"] and not first["is_read"], "emergency is pinned & unread")
before = get("/api/announcements/unread-count/", RA).json()["unread"]
post(f"/api/announcements/{first['id']}/read/", RA)
ok(get("/api/announcements/banner/", RA).json() == [] and get("/api/announcements/unread-count/", RA).json()["unread"] == before - 1, "reading clears the banner and unread count")
ok(len(get("/api/announcements/banner/", CN).json()) == 1, "banner is per-person")
ok("Fire drill at 3pm" not in titles(RA, "?unread=1"), "unread filter excludes read items")
post("/api/announcements/read-all/", RA); ok(get("/api/announcements/unread-count/", RA).json()["unread"] == 0, "read-all")
ok(results(get("/api/announcements/", RA))[0]["title"] == "Fire drill at 3pm", "pinned notice sorts first")
ok(len(results(get("/api/announcements/?search=bus", CN))) == 1, "search works")

# audience preview must equal who actually sees it
from apps.announcements.services import visible_to
from apps.announcements.models import Announcement
combos = [
    dict(), dict(target_departments=[cse.id]), dict(target_roles=["student"]), dict(target_roles=["student", "faculty"]),
    dict(hostel_scope="residents"), dict(hostel_scope="non_residents", target_departments=[ece.id]),
    dict(hostel_scope="residents", target_hostels=[hA.id]), dict(target_departments=[cse.id], target_roles=["student"], hostel_scope="non_residents"),
]
for combo in combos:
    preview = post("/api/announcements/audience/", ADM, {"type": "general", **combo}).json()["count"]
    posted = post("/api/announcements/", ADM, body(title=f"aud-{combos.index(combo)}", **combo)).json()["id"]
    actual = sum(1 for u in NON_ADMIN if visible_to(u).filter(pk=posted).exists())
    ok(preview == actual, f"audience preview ({preview}) == people who actually see it ({actual}) for {combo or 'everyone'}")

# manage
mine = get("/api/announcements/mine/", HST).json(); ok({a["title"] for a in mine} == {"Water cut tomorrow", "Hostel A only"}, "'mine' lists only my own posts")
vid = results(get("/api/announcements/?search=Faculty meeting", FAC))[0]["id"]
ok(post(f"/api/announcements/{vid}/deactivate/", FAC).status_code == 403, "non-author can't remove someone else's notice")
ok(post(f"/api/announcements/{vid}/deactivate/", ADM).status_code == 200 and "Faculty meeting" not in titles(FAC), "admin removes a notice")
a = Announcement.objects.get(title="Holiday on Friday"); a.expires_at = now - timedelta(minutes=1); a.save()
ok("Holiday on Friday" not in titles(RA), "expired notices disappear")

# =============================================================== EVENTS
print("\n== Events")
ok(get("/api/events/organiser-types/", RA).json() == [] and "placement" in {t["value"] for t in get("/api/events/organiser-types/", TP).json()}
   and "placement" not in {t["value"] for t in get("/api/events/organiser-types/", FAC).json()}, "organiser types by role")
start, end = now + timedelta(days=2), now + timedelta(days=2, hours=3)
ev = lambda **k: {"title": "AI Workshop", "description": "Hands-on, bring a laptop; basics only.", "type": "workshop", "venue": "Seminar Hall, Block B",
                 "starts_at": iso(start), "ends_at": iso(end), "registration_required": True, "capacity": 2, **k}
ok(post("/api/events/", RA, ev()).status_code == 403, "student can't organise")
ok(post("/api/events/", FAC, ev(type="placement")).status_code == 403, "faculty can't organise placement events")
ok(post("/api/events/", TP, ev(starts_at=iso(now - timedelta(days=1)), ends_at=iso(now))).status_code == 400, "past start rejected")
ok(post("/api/events/", TP, ev(ends_at=iso(start - timedelta(hours=1)))).status_code == 400, "end before start rejected")
ok(post("/api/events/", TP, ev(registration_deadline=iso(start + timedelta(hours=1)))).status_code == 400, "deadline after start rejected")
ok(post("/api/events/", TP, ev(capacity=0)).status_code == 400, "capacity 0 rejected")
e = post("/api/events/", TP, ev()); ok(e.status_code == 201 and e.json()["spots_left"] == 2, "T&P creates a workshop with 2 seats"); eid = e.json()["id"]

ok(post(f"/api/events/{eid}/register/", RA).json()["my_registration"] == "registered", "first student registers")
ok(post(f"/api/events/{eid}/register/", RB).json()["my_registration"] == "registered", "second student registers")
ok(post(f"/api/events/{eid}/register/", CN).json()["my_registration"] == "waitlisted", "third goes on the waitlist (event full)")
ok(post(f"/api/events/{eid}/register/", RA).status_code == 400, "double registration rejected")
r = post(f"/api/events/{eid}/unregister/", RA).json(); ok(r["my_registration"] is None, "first student unregisters")
ok(get(f"/api/events/{eid}/", CN).json()["my_registration"] == "registered", "waitlisted student is promoted automatically")
ok(post(f"/api/events/{eid}/register/", RA).json()["my_registration"] == "waitlisted", "re-registering into a full event waitlists")
ok(get(f"/api/events/{eid}/", RA).json()["spots_left"] == 0 and get(f"/api/events/{eid}/", RA).json()["registered_count"] == 2, "spots_left/registered_count correct")
ok(post(f"/api/events/{eid}/unregister/", EN).status_code == 400, "unregistering when not registered rejected")
ok(get(f"/api/events/{eid}/registrants/", RA).status_code == 403, "student can't see registrants")
reg = get(f"/api/events/{eid}/registrants/", TP).json(); ok(len(reg) == 3 and {x["status"] for x in reg} == {"registered", "waitlisted"}, "organiser sees registrants and waitlist")
ok(post(f"/api/events/{eid}/register/", OUT).status_code == 404, "other college can't see/register")

ics = c.get(f"/api/events/{eid}/ics/", **RA)
ok(ics.status_code == 200 and ics["Content-Type"].startswith("text/calendar") and b"BEGIN:VCALENDAR" in ics.content and b"BEGIN:VALARM" in ics.content and b"SUMMARY:AI Workshop" in ics.content, "ICS download with built-in reminder")
ok(b"Seminar Hall\\, Block B" in ics.content and b"Hands-on\\, bring a laptop\\; basics only." in ics.content, "ICS escapes commas and semicolons")

free = post("/api/events/", FAC, ev(title="Open seminar", type="seminar", registration_required=False, capacity=None)).json()
ok(post(f"/api/events/{free['id']}/register/", RA).status_code == 400, "no-registration event can't be registered for")
closed = post("/api/events/", TP, ev(title="Closed reg", registration_deadline=iso(now - timedelta(hours=1)))).json()
ok(closed["registration_open"] is False and post(f"/api/events/{closed['id']}/register/", RA).status_code == 400, "registration closed after the deadline")

ok(post(f"/api/events/{eid}/cancel/", RA).status_code == 403, "student can't cancel an event")
ok(post(f"/api/events/{eid}/cancel/", TP).json()["status"] == "cancelled", "organiser cancels")
ok(post(f"/api/events/{eid}/register/", EN).status_code == 400, "can't register for a cancelled event")
ok(post(f"/api/events/{eid}/cancel/", TP).status_code == 400, "double cancel rejected")

past = Event_ = None
from apps.events.models import Event
Event.objects.create(college=bbdu, organizer=tp, title="Old fest", venue="Ground", starts_at=now - timedelta(days=5), ends_at=now - timedelta(days=5) + timedelta(hours=2), type="event")
ok("Old fest" not in {x["title"] for x in results(get("/api/events/", RA))}, "default list = upcoming only")
ok("Old fest" in {x["title"] for x in results(get("/api/events/?scope=past", RA))}, "scope=past lists finished events")
d = timezone.localtime(now + timedelta(days=2)).date().isoformat()   # the *local* day, as the calendar sends it
ok("Open seminar" in {x["title"] for x in results(get(f"/api/events/?from={d}&to={d}", RA))}, "from/to date filter (calendar month queries)")
ok("Open seminar" not in {x["title"] for x in results(get("/api/events/?from=2030-01-01&to=2030-01-31", RA))}, "date filter excludes other months")
ok({x["title"] for x in results(get("/api/events/?registered=1", CN))} == {"AI Workshop"}, "registered=1 lists only my events")

# =============================================================== HOSTEL
print("\n== Hostel")
ok(get("/api/hostel/overview/", CN).status_code == 403 and get("/api/hostel/leave/", CN).status_code == 403, "day scholars are blocked from the Hostel module (server-side)")
o = get("/api/hostel/overview/", RA).json(); ok(o["hostel"]["warden_name"] == "Mr. Verma" and o["room"] == "101" and o["is_staff"] is False, "resident overview: hostel, warden, room")
ok(get("/api/hostel/overview/", HST).json()["is_staff"] is True, "hostel staff overview")
ok(get("/api/hostel/overview/", OUT).status_code == 403, "other-college non-resident blocked")

item = lambda **k: {"kind": "timing", "title": "Gate closes", "content": "10:00 PM", **k}
ok(post("/api/hostel/info/", RA, item()).status_code == 403, "resident can't add hostel info")
post("/api/hostel/info/", HST, item()); post("/api/hostel/info/", HST, item(kind="rule", title="Quiet hours", content="After 11 PM", hostel=hA.id))
post("/api/hostel/info/", HST, item(kind="contact", title="Night warden", phone="+919222222222", hostel=hB.id))
ra_titles = {i["title"] for i in get("/api/hostel/info/", RA).json()}; rb_titles = {i["title"] for i in get("/api/hostel/info/", RB).json()}
ok(ra_titles == {"Gate closes", "Quiet hours"} and rb_titles == {"Gate closes", "Night warden"}, "residents see college-wide + only their own hostel's info")
ok(len(get("/api/hostel/info/?kind=contact", HST).json()) == 1, "kind filter")
iid = next(i["id"] for i in get("/api/hostel/info/", HST).json() if i["title"] == "Gate closes")
ok(c.delete(f"/api/hostel/info/{iid}/", **RA).status_code == 403 and c.delete(f"/api/hostel/info/{iid}/", **HST).status_code == 204, "only staff can delete info")

lv = lambda **k: {"leave_type": "outing", "from_at": iso(now + timedelta(days=1)), "to_at": iso(now + timedelta(days=1, hours=6)), "destination": "City mall", "reason": "Shopping", **k}
ok(post("/api/hostel/leave/", CN, lv()).status_code == 403, "day scholar can't request leave")
ok(post("/api/hostel/leave/", RA, lv(to_at=iso(now + timedelta(hours=1)), from_at=iso(now + timedelta(hours=2)))).status_code == 400, "return before departure rejected")
ok(post("/api/hostel/leave/", RA, lv(from_at=iso(now - timedelta(days=3)), to_at=iso(now - timedelta(days=2)))).status_code == 400, "leave entirely in the past rejected")
ok(post("/api/hostel/leave/", RA, lv(to_at=iso(now + timedelta(days=45)))).status_code == 400, "leave longer than 30 days rejected")
l1 = post("/api/hostel/leave/", RA, lv()); ok(l1.status_code == 201 and l1.json()["status"] == "pending", "resident requests an outing"); l1id = l1.json()["id"]
ok(post("/api/hostel/leave/", RA, lv(from_at=iso(now + timedelta(days=1, hours=2)))).status_code == 400, "overlapping request rejected")
ok(len(results(get("/api/hostel/leave/", RB))) == 0 and len(results(get("/api/hostel/leave/", RA))) == 1 and len(results(get("/api/hostel/leave/", HST))) == 1, "residents see only their own; staff see all")
ok(post(f"/api/hostel/leave/{l1id}/decide/", RA, {"approve": True}).status_code == 403, "resident can't approve their own leave")
ok(post(f"/api/hostel/leave/{l1id}/decide/", HST, {"approve": False}).status_code == 400, "rejecting without a reason is refused")
ok(post(f"/api/hostel/leave/{l1id}/decide/", HST, {"approve": True, "note": "Back by 9 PM"}).json()["status"] == "approved", "warden approves")
ok(post(f"/api/hostel/leave/{l1id}/decide/", HST, {"approve": False, "note": "x"}).status_code == 400, "can't decide twice")
ok(post(f"/api/hostel/leave/{l1id}/cancel/", RB).status_code == 404, "another resident can't cancel it")
ok(post(f"/api/hostel/leave/{l1id}/cancel/", RA).json()["status"] == "cancelled", "owner cancels an approved future leave")
l2 = post("/api/hostel/leave/", RA, lv(leave_type="home_leave", destination="Home", reason="Festival")); ok(l2.status_code == 201, "can re-request after cancelling")
ok(post(f"/api/hostel/leave/{l2.json()['id']}/decide/", HST, {"approve": False, "note": "Exams that week"}).json()["decision_note"] == "Exams that week", "rejection note stored")
ok(get("/api/hostel/overview/", HST).json()["pending_leave"] == 0, "staff pending counter updates")

rq = post("/api/hostel/room-requests/", RA, {"request_type": "key", "description": "Lost my room key, need a replacement."}); rqid = rq.json()["id"]
ok(rq.status_code == 201 and post("/api/hostel/room-requests/", CN, {"request_type": "key", "description": "x" * 20}).status_code == 403, "room request: residents only")
ok(post("/api/hostel/room-requests/", RA, {"request_type": "key", "description": "short"}).status_code == 400, "vague room request rejected")
ok(post(f"/api/hostel/room-requests/{rqid}/decide/", HST, {"status": "completed"}).status_code == 400, "pending can't jump straight to completed")
ok(post(f"/api/hostel/room-requests/{rqid}/decide/", HST, {"status": "rejected"}).status_code == 400, "rejection needs a reason")
ok(post(f"/api/hostel/room-requests/{rqid}/decide/", RA, {"status": "approved"}).status_code == 403, "resident can't decide")
ok(post(f"/api/hostel/room-requests/{rqid}/decide/", HST, {"status": "approved", "response": "Collect from office"}).json()["status"] == "approved", "approved")
ok(post(f"/api/hostel/room-requests/{rqid}/decide/", HST, {"status": "completed"}).json()["status"] == "completed", "approved -> completed")

# =============================================================== MESS
print("\n== Mess")
ok(get("/api/mess/menu/", CN).status_code == 403, "day scholars blocked from Mess (server-side)")
ok(get("/api/mess/menu/", RA).status_code == 200 and get("/api/mess/menu/", MST).status_code == 200, "residents and mess staff allowed")
wk = get("/api/mess/menu/", RA).json(); ok(len(wk["days"]) == 7 and sum(d["is_today"] for d in wk["days"]) == 1, "week view with exactly one 'today'")
ok(get("/api/mess/menu/editor/", RA).status_code == 403 and put("/api/mess/menu/editor/", RA, {"menu": []}).status_code == 403, "students can't use the menu editor")
ok(put("/api/mess/menu/editor/", MST, {"hostel": None, "menu": [{"weekday": 0, "meal": "breakfast", "items": "Poha, Tea"}, {"weekday": 0, "meal": "lunch", "items": "Dal\nRice\nRoti"}],
   "timings": [{"meal": "breakfast", "start_time": "07:30", "end_time": "09:30"}]}).status_code == 200, "mess staff saves the college-wide menu")
ok(put("/api/mess/menu/editor/", MST, {"menu": [], "timings": [{"meal": "lunch", "start_time": "14:00", "end_time": "13:00"}]}).status_code == 400, "end time before start rejected")
put("/api/mess/menu/editor/", MST, {"hostel": hA.id, "menu": [{"weekday": 0, "meal": "breakfast", "items": "Upma"}]})
mon = lambda H: get("/api/mess/menu/", H).json()["days"][0]["meals"]
ok(mon(RA)["breakfast"]["items"] == ["Upma"] and mon(RB)["breakfast"]["items"] == ["Poha", "Tea"], "hostel-specific menu overrides college-wide for that hostel only")
ok(mon(RA)["lunch"]["items"] == ["Dal", "Rice", "Roti"] and mon(RA)["breakfast"]["start"] == "07:30", "lines/commas parsed; timings fall back to college-wide")
put("/api/mess/menu/editor/", MST, {"hostel": hA.id, "menu": [{"weekday": 0, "meal": "breakfast", "items": ""}]})
ok(mon(RA)["breakfast"]["items"] == ["Poha", "Tea"], "blank items delete the override")
ok(len(get("/api/mess/menu/editor/?hostel=all", MST).json()["menu"]) == 2, "editor loads the college-wide scope")
lt = timezone.localtime()
if 1 <= lt.hour < 23:
    put("/api/mess/menu/editor/", MST, {"timings": [{"meal": "snacks", "start_time": (lt - timedelta(hours=1)).strftime("%H:%M"), "end_time": (lt + timedelta(hours=1)).strftime("%H:%M")}]})
    today_meals = next(d for d in get("/api/mess/menu/", RA).json()["days"] if d["is_today"])["meals"]
    ok(today_meals["snacks"]["status"] == "serving", "a meal in its time window is flagged 'serving'")

fb = lambda **k: {"kind": "feedback", "meal": "lunch", "rating": 4, "comment": "Good", **k}
ok(post("/api/mess/feedback/", CN, fb()).status_code == 403, "day scholar can't leave mess feedback")
ok(post("/api/mess/feedback/", RA, fb(meal="")).status_code == 400 and post("/api/mess/feedback/", RA, fb(rating=0)).status_code == 400, "feedback needs a meal and a 1-5 rating")
ok(post("/api/mess/feedback/", RA, fb()).status_code == 201, "resident rates lunch")
ok(post("/api/mess/feedback/", RA, fb(rating=2)).status_code == 400, "one rating per meal per day")
ok(post("/api/mess/feedback/", RA, fb(meal="dinner", date=(timezone.localdate() + timedelta(days=1)).isoformat())).status_code == 400, "future-dated feedback rejected")
ok(post("/api/mess/feedback/", RA, fb(meal="dinner", date=(timezone.localdate() - timedelta(days=5)).isoformat())).status_code == 400, "feedback older than 2 days rejected")
post("/api/mess/feedback/", RB, fb(rating=2))
cp = lambda **k: {"kind": "complaint", "category": "hygiene", "comment": "Found a hair in the dal at lunch today.", **k}
ok(post("/api/mess/feedback/", RA, cp(category="")).status_code == 400 and post("/api/mess/feedback/", RA, cp(comment="bad")).status_code == 400, "complaint needs category and detail")
cid = post("/api/mess/feedback/", RA, cp()).json()["id"]
ok(len(results(get("/api/mess/feedback/", RB))) == 1 and len(results(get("/api/mess/feedback/", RA))) == 2, "residents see only their own feedback")
sf = results(get("/api/mess/feedback/?kind=complaint", MST)); ok(len(sf) == 1 and sf[0]["student_name"] == "Resa", "mess staff see all complaints with names")
ok(post(f"/api/mess/feedback/{cid}/respond/", RA, {"status": "resolved", "response": "ok"}).status_code == 403, "resident can't resolve a complaint")
ok(post(f"/api/mess/feedback/{cid}/respond/", MST, {"status": "resolved", "response": "Cook has been warned; hairnets now mandatory."}).json()["status"] == "resolved", "staff resolve with a response")
ok("hairnets" in results(get("/api/mess/feedback/?kind=complaint", RA))[0]["response"], "student reads the response")
rated = results(get("/api/mess/feedback/?kind=feedback", MST))[0]["id"]
ok(post(f"/api/mess/feedback/{rated}/respond/", MST, {"status": "resolved", "response": "x"}).status_code == 400, "plain ratings can't be 'responded' to")
sm = get("/api/mess/feedback/summary/", MST).json(); lunch = next(m for m in sm["per_meal"] if m["meal"] == "lunch")
ok(lunch["count"] == 2 and lunch["average"] == 3.0 and sm["open_complaints"] == 0, "staff summary: average lunch rating 3.0, no open complaints")
ok(get("/api/mess/feedback/summary/", RA).status_code == 403, "students can't view the summary")

# waste + MealShare link
today = timezone.localdate().isoformat()
wl = lambda **k: {"date": today, "meal": "lunch", "prepared_servings": 100, "leftover_servings": 20, **k}
ok(post("/api/mess/waste/", RA, wl()).status_code == 403, "students can't log waste")
ok(post("/api/mess/waste/", MST, wl(leftover_servings=120)).status_code == 400, "leftover > prepared rejected")
ok(post("/api/mess/waste/", MST, wl(date=(timezone.localdate() + timedelta(days=1)).isoformat())).status_code == 400, "future date rejected")
share = lambda **k: {"title": "Extra lunch: rice & dal", "food_type": "veg", "quantity_servings": 10, "pickup_location": "Mess back door", "consume_before": iso(now + timedelta(hours=2)), **k}
ok(post("/api/mess/waste/", MST, wl(leftover_servings=30, share=share(quantity_servings=40))).status_code == 400, "sharing more than the leftover rejected")
ok(post("/api/mess/waste/", MST, wl(leftover_servings=30, share=share(consume_before=iso(now - timedelta(hours=1))))).status_code == 400, "past consume-before rejected")
ok(post("/api/mess/waste/", MST, wl()).status_code == 201, "log a meal with plain waste")
r = post("/api/mess/waste/", MST, wl(leftover_servings=30, share=share())); ok(r.status_code == 201 and r.json()["shared_servings"] == 10 and r.json()["wasted_servings"] == 20, "log leftovers and share 10 servings in one step")
ms = results(get("/api/mealshare/?status=available", CN)); ok(any(m["title"] == "Extra lunch: rice & dal" and m["source"] == "hostel_mess" and m["quantity_servings"] == 10 for m in ms), "the surplus appears in MealShare for ALL students (even day scholars)")
fid = r.json()["food_share"]; rr = post("/api/mealshare/requests/", CN, {"food_share": fid, "message": "Can I collect?"}); ok(rr.status_code == 201, "a day scholar requests the shared mess food through MealShare")
ok(post(f"/api/mealshare/requests/{rr.json()['id']}/approve/", MST).status_code == 200, "mess staff (the sharer) approve the pickup")
post("/api/mess/waste/", MST, wl(hostel=hB.id, prepared_servings=50, leftover_servings=5))
sa = get("/api/mess/waste/", RA).json()["summary"]; sb = get("/api/mess/waste/", RB).json()["summary"]
ok(sa["prepared"] == 200 and sa["wasted"] == 40 and sa["rescued_via_mealshare"] == 10 and sa["waste_percent"] == 20.0, "resident A summary: 200 prepared, 40 wasted (20%), 10 rescued")
ok(sb["prepared"] == 250 and sb["wasted"] == 45, "resident B also sees their own hostel's log")
ok(len(sa["by_day"]) == 1 and get("/api/mess/waste/", CN).status_code == 403, "per-day data; day scholars blocked")
print("\nALL CAMPUS-LIFE CHECKS PASSED")
