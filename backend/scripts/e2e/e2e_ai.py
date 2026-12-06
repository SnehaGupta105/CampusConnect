import os, sys, io, json, tempfile, django
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.dev")
django.setup()
from django.conf import settings
if "sqlite" not in settings.DATABASES["default"]["ENGINE"]:
    raise SystemExit("Refusing to run: this script creates users and data. Point DB_ENGINE at a throwaway SQLite file first (see TESTING.md).")
settings.MEDIA_ROOT = tempfile.mkdtemp()   # uploaded test photos go to a temp dir, not the project

from datetime import datetime, time as dtime, timedelta
from unittest import mock
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client
from django.utils import timezone
from PIL import Image, ImageDraw
from apps.accounts.models import User, Profile, Role
from apps.campuses.models import College, Department, Hostel
from apps.complaints.models import Complaint
from apps.lost_found.models import LostItem, FoundItem, LostFoundMatch, ClaimRequest
from apps.ai_services import images as ai_images

c = Client(); J = "application/json"
bbdu, nitm, itm = (College.objects.get(code=x) for x in ("BBDU", "NITM", "ITM"))
cse = Department.objects.get(college=bbdu, code="CSE"); ece = Department.objects.get(college=bbdu, code="ECE")
nitm_dept = Department.objects.filter(college=nitm).first(); itm_dept = Department.objects.filter(college=itm).first()
Hostel.objects.create(college=bbdu, name="Boys Hostel A", hostel_type="boys")
Hostel.objects.create(college=nitm, name="Tagore Bhawan", hostel_type="boys")
now = timezone.now(); iso = lambda d: d.isoformat(); n = [0]

def mk(email, role, dept, college):
    n[0] += 1
    u = User.objects.create_user(email=email, password="Str0ng!Pass")
    Profile.objects.create(user=u, full_name=email.split("@")[0].title(), phone="+919000000000", role=Role.objects.get(name=role),
        college=college, department=dept, id_number=f"AI{n[0]}", verification_status="approved")
    r = c.post("/api/auth/login/", data={"email": email, "password": "Str0ng!Pass"}, content_type=J)
    return u, {"HTTP_AUTHORIZATION": "Bearer " + r.json()["access"]}

stu, S = mk("stu@x.com", "student", cse, bbdu); stu2, S2 = mk("stu2@x.com", "student", ece, bbdu); fin, FIN = mk("fin@x.com", "student", cse, bbdu)
tp, TP = mk("tp@x.com", "tp_cell", None, bbdu); adm, ADM = mk("adm@x.com", "admin", None, bbdu)
out, OUT = mk("out@x.com", "student", nitm_dept, nitm); nadm, NADM = mk("nadm@x.com", "admin", None, nitm)
iadm, IADM = mk("iadm@x.com", "admin", None, itm)

def ok(cond, msg): assert cond, msg; print("ok  -", msg)
def post(path, H, data=None): return c.post(path, data=data if data is not None else {}, content_type=J, **H)
def get(path, H=None, **kw): return c.get(path, **(H or {}), **kw)
def results(r): j = r.json(); return j["results"] if isinstance(j, dict) and "results" in j else j

# ================================================================ CLASSIFIER
print("\n== Smart complaint categorisation")
def clf(text, H=S): r = post("/api/ai/complaints/classify/", H, {"text": text}); assert r.status_code == 200, r.content; return r.json()
cases = [
    ("Hostel bathroom has no water.", dict(category="water", location="Hostel", priority="high")),
    ("Wifi is very slow in the library", dict(category="wifi", location="Library", priority="medium")),
    ("Fan in classroom 204 not working, exams tomorrow", dict(category="electricity", location="Classroom", room="204", priority="high")),
    ("Sparking from the socket in room 12, dangerous", dict(category="electricity", priority="urgent")),
    ("The bench in lab 3 is broken", dict(category="furniture", location="Lab", room="3", priority="low")),
    ("Dustbins overflowing near the canteen, bad smell", dict(category="cleanliness", location="Mess / Canteen")),
    ("Someone stole my bicycle from the parking", dict(category="security", location="Parking", priority="urgent")),
    ("Toilets in block C are blocked and dirty", dict(category="washroom", building="Block C", priority="high")),
    ("Projector in the seminar hall not displaying", dict(category="classroom")),
    ("Door lock broken in my hostel room", dict(category="hostel_maintenance")),
    ("The tap in the washroom keeps dripping", dict(category="water")),
    ("Internet is down in my room", dict(category="wifi")),
    ("Mess food has cockroaches", dict(category="cleanliness", priority="high")),
    ("Small scratch on the table, no rush", dict(priority="low")),
]
for text, expected in cases:
    r = clf(text); bad = {k: (v, r[k]) for k, v in expected.items() if r[k] != v}
    ok(not bad, f"“{text}” -> " + ", ".join(f"{k}={r[k]}" for k in expected) + (f"   MISMATCH {bad}" if bad else ""))
for junk in ("qwxz plmk vbnm", "the lift is stuck"):
    r = clf(junk); ok(r["category"] == "other" and r["low_confidence"], f"unfamiliar text “{junk}” -> honest 'not sure' (other, low confidence), not a confident guess")
r = clf("Water not coming in Boys Hostel A"); ok(r["building"] == "Boys Hostel A" and r["location"] == "Hostel", "building is recognised from this college's real hostel names")
ok(clf("Water not coming in Tagore Bhawan")["building"] is None and clf("Water not coming in Tagore Bhawan", OUT)["building"] == "Tagore Bhawan", "…and only from the user's OWN college's hostels")
r = clf("Hostel bathroom has no water."); ok(r["reasons"] and r["confidence"] > 0.5 and isinstance(r["alternatives"], list) and "learned_from_college_complaints" in r["model"], "response carries reasons, confidence, alternatives and model info")
ok(c.post("/api/ai/complaints/classify/", data={"text": "No water in the bathroom"}, content_type=J).status_code == 401, "classifier requires login")
ok(post("/api/ai/complaints/classify/", S, {"text": "abc"}).status_code == 400, "too-short text rejected")

print("\n== Learning from the college's own complaints")
before = clf("zorbax needs servicing"); ok(before["category"] == "other" and before["low_confidence"], "an invented word is unknown at first (no confident guess)")
for i in range(8):
    r = post("/api/complaints/", S, {"title": f"Zorbax problem {i}", "description": "zorbax broken again, needs servicing", "category": "furniture", "priority": "medium"})
    assert r.status_code == 201, r.content
after = clf("zorbax needs servicing"); ok(after["category"] == "furniture" and not after["low_confidence"] and after["model"]["learned_from_college_complaints"] >= 8, "after 8 labelled complaints the model has learned the word -> furniture")
ok(clf("zorbax needs servicing", OUT)["category"] == "other", "…but another college's model is unaffected (no cross-college leakage)")
for i in range(8):   # complaints where the reporter just accepted the AI suggestion must NOT teach the model (feedback-loop guard)
    post("/api/complaints/", S, {"title": f"Quuxel issue {i}", "description": "quuxel frobnicates wildly", "category": "security", "priority": "high", "used_ai_suggestion": True})
qx = clf("quuxel frobnicates wildly")
ok(qx["category"] == "other" and qx["model"]["learned_from_college_complaints"] == 8, "complaints filed by accepting the AI's suggestion are excluded from training (no feedback loop): still only the 8 real ones learned")
rows = Complaint.objects.filter(title__startswith="Zorbax problem")
ok(all(r.ai_category and r.ai_priority and r.ai_confidence is not None for r in rows) and Complaint.objects.filter(title__startswith="Quuxel").first().used_ai_suggestion, "every complaint stores what the AI suggested (+ whether it was applied)")
with mock.patch("apps.ai_services.complaints.classify", side_effect=RuntimeError("model exploded")):
    r = post("/api/complaints/", S, {"title": "Fan broken in lab", "description": "fan not working", "category": "electricity", "priority": "medium"})
ok(r.status_code == 201 and Complaint.objects.get(pk=r.json()["id"]).ai_category == "", "a classifier failure never blocks filing a complaint")

# ================================================================ LOST & FOUND
print("\n== Lost & Found matching")
def png(im, name):
    buf = io.BytesIO(); im.save(buf, "PNG"); return SimpleUploadedFile(name, buf.getvalue(), content_type="image/png")
def pic_a(size=(200, 150), bright=0):
    w, h = size; im = Image.new("RGB", size, (120 + bright, 70 + bright, 30 + bright)); d = ImageDraw.Draw(im)
    d.rectangle([w * .2, h * .3, w * .8, h * .7], fill=(40, 20, 10)); d.ellipse([w * .4, h * .1, w * .5, h * .2], fill=(200, 180, 60)); d.rectangle([w * .25, h * .75, w * .45, h * .85], fill=(230, 230, 230)); return im
def pic_b(size=(200, 150)):
    w, h = size; im = Image.new("RGB", size, (30, 60, 140)); d = ImageDraw.Draw(im)
    d.ellipse([w * .3, h * .2, w * .7, h * .8], fill=(250, 250, 250))
    for i in range(5): d.rectangle([0, h * i / 5, w * .15, h * i / 5 + 6], fill=(255, 200, 0))
    return im
def item(kind, H, image=None, **kw):
    base = {"item_name": "x", "category": "other", "description": "", "location": "Library"}
    base.update({"lost": {"lost_at": iso(now - timedelta(hours=5))}, "found": {"found_at": iso(now - timedelta(hours=1))}}[kind]); base.update(kw)
    if image is None: r = post(f"/api/lost-found/{kind}/", H, base)
    else: r = c.post(f"/api/lost-found/{kind}/", data={**base, "image": image}, **H)
    assert r.status_code == 201, r.content; return r.json()
def matches_of(kind, id_, H): return get(f"/api/lost-found/{kind}/{id_}/matches/", H).json()

L1 = item("lost", S, item_name="Black wallet", category="accessories", description="Black leather wallet with college ID card", location="Library main hall")
F1 = item("found", FIN, item_name="Black leather walet", category="accessories", description="Found a purse with ID card near the library", location="Central library")
m = matches_of("lost", L1["id"], S); ok(len(m) == 1 and m[0]["score"] >= 0.5, f"typo ('walet') + synonym ('purse') still match (score {m[0]['score']})")
b = m[0]["breakdown"]; ok({"text", "category", "location", "time", "image", "colour", "reasons", "warnings"} <= set(b), "every match stores a full score breakdown")
ok("Same category" in b["reasons"] and "Same place" in b["reasons"] and "Same colour" in b["reasons"] and b["location"] >= 0.5, f"…with human-readable reasons: {b['reasons']}")
F2 = item("found", FIN, item_name="Brown wallet", category="accessories", description="brown leather wallet", location="Library")
m = matches_of("lost", L1["id"], S)
ok(len(m) == 2 and m[0]["found_item"]["id"] == F1["id"] and m[0]["score"] > m[1]["score"], "a later, WORSE report doesn't displace the better one (an already-matched item still gets compared)")
wb = m[1]["breakdown"]; ok(wb["colour"] == "different" and "Different colour mentioned" in wb["warnings"] and m[0]["breakdown"]["colour"] == "same", "black vs brown is flagged as a warning, black=black counts for it")
ok([x["score"] for x in m] == sorted((x["score"] for x in m), reverse=True), "matches are returned best first")
L2 = item("lost", S, item_name="Red bicycle helmet", category="other", description="Red helmet", location="Parking")
F3 = item("found", FIN, item_name="Silver laptop charger", category="electronics", description="HP laptop charger", location="Canteen")
ok(not LostFoundMatch.objects.filter(found_item_id=F3["id"]).exists(), "an unrelated item is not matched")
ok(LostItem.objects.get(pk=L2["id"]).status == "open", "…and doesn't flip unrelated reports to 'possible match' (old bug: it did)")
U = item("lost", S, item_name="Blue umbrella", category="other", description="Blue umbrella", location="Library", lost_at=iso(now))
item("found", FIN, item_name="Blue umbrella", category="other", description="Blue umbrella", location="Library", found_at=iso(now - timedelta(days=10)))
ok(not LostFoundMatch.objects.filter(lost_item_id=U["id"]).exists(), "an identical report filed as found 10 days BEFORE it was lost is not matched")
item("found", OUT, item_name="Black leather wallet", category="accessories", description="Black leather wallet with ID card", location="Library main hall")
ok(LostFoundMatch.objects.filter(lost_item_id=L1["id"]).count() == 2, "another college's report never matches")

print("\n== Photo similarity")
lp = item("lost", S, image=png(pic_a(), "a.png"), item_name="Grey pouch", category="bags", description="Pouch with a zip", location="Block D lobby")
fa = item("found", FIN, image=png(pic_a((120, 90), bright=15), "a2.png"), item_name="Grey pouch", category="bags", description="Pouch with a zip", location="Block D lobby")
fb = item("found", FIN, image=png(pic_b(), "b.png"), item_name="Grey pouch", category="bags", description="Pouch with a zip", location="Block D lobby")
fn = item("found", FIN, item_name="Grey pouch", category="bags", description="Pouch with a zip", location="Block D lobby")
mm = {x["found_item"]["id"]: x for x in matches_of("lost", lp["id"], S)}
ok(mm[fa["id"]]["breakdown"]["image"] > 0.5 and "Photos look alike" in mm[fa["id"]]["breakdown"]["reasons"], f"the same picture (resized + brightened) counts as evidence ({mm[fa['id']]['breakdown']['image']})")
ok(mm[fb["id"]]["breakdown"]["image"] == 0 and mm[fn["id"]]["breakdown"]["image"] is None, "a different picture adds nothing; no picture = no evidence")
ok(mm[fa["id"]]["score"] > mm[fb["id"]]["score"] and abs(mm[fb["id"]]["score"] - mm[fn["id"]]["score"]) < 1e-9, "a matching photo ranks first, and a non-matching photo is never held against a candidate")
li = LostItem.objects.get(pk=lp["id"]); ok(len(li.image_hash) == 16 and len(li.image_hist) == 19, "photo signature is computed and stored on upload")
ok(ai_images.signature(io.BytesIO(b"not an image")) == (None, None), "an unreadable image is ignored, not an error")

print("\n== Claim flow still works")
cl = post("/api/lost-found/claims/", S, {"found_item": F1["id"], "lost_item": L1["id"], "verification_answer": "It has a small tear near the coin pocket."}); ok(cl.status_code == 201, "claim filed")
ok(post(f"/api/lost-found/claims/{cl.json()['id']}/decide/", FIN, {"approve": True, "note": "match"}).json()["status"] == "approved", "finder approves")
ok(post(f"/api/lost-found/claims/{cl.json()['id']}/complete/", FIN).json()["status"] == "completed", "handover confirmed")
ok(LostItem.objects.get(pk=L1["id"]).status == "closed" and FoundItem.objects.get(pk=F1["id"]).status == "handed_over", "items are closed after handover")
item("found", FIN, item_name="Black wallet", category="accessories", description="Black leather wallet", location="Library main hall")
ok(LostFoundMatch.objects.filter(lost_item_id=L1["id"]).count() == 2, "a returned (closed) item is no longer a match candidate")

# ================================================================ SEARCH
print("\n== Smart search")
def search(q, H=S): return get("/api/ai/search/", H, data={"q": q})
r = search("I need to talk to someone about fees").json(); ok(r["services"][0]["id"] == "fees" and r["method"], "“talk to someone about fees” -> fee help first")
for phrase in ("I can't afford my tuition installment, college dues are pending", "my money is short and I cannot pay the college this term"):
    ok(any(s["id"] == "fees" for s in search(phrase).json()["services"]), f"paraphrase still reaches fee help: “{phrase}”")
post("/api/donations/", S2, {"title": "Calculus textbook for first year", "category": "books", "condition": "good", "quantity": 1, "pickup_location": "Block B"})
ok(search("calculus book").json()["results"]["donations"][0]["title"] == "Calculus textbook for first year", "finds a donation by meaning (“book” ~ “textbook”)")
ok(search("calculus", OUT).json()["results"]["donations"] == [], "other colleges' donations never appear")
post("/api/announcements/", ADM, {"title": "ECE lab timetable change", "body": "ECE labs move to the new block from Monday.", "type": "general", "target_departments": [ece.id]})
ok(search("lab timetable", S2).json()["results"]["announcements"] and not search("lab timetable", S).json()["results"]["announcements"], "announcement search respects targeting (ECE sees it, CSE doesn't)")
st = now + timedelta(days=1)
post("/api/events/", TP, {"title": "Machine learning workshop", "description": "Hands-on intro", "type": "workshop", "venue": "Seminar Hall", "starts_at": iso(st), "ends_at": iso(st + timedelta(hours=3)), "registration_required": True, "capacity": 30})
ok(search("machine learning workshop").json()["results"]["events"][0]["title"] == "Machine learning workshop", "finds upcoming events")
post("/api/mealshare/", FIN, {"title": "Veg biryani leftovers", "description": "20 plates", "source": "hostel_mess", "food_type": "veg", "quantity_servings": 20, "pickup_location": "Mess", "consume_before": iso(now + timedelta(hours=3))})
ok(search("biryani").json()["results"]["food"][0]["title"] == "Veg biryani leftovers", "finds shared food")
item("lost", S, item_name="Silver water bottle", category="other", description="Steel flask with a dent near the cap", location="Gym")
item("found", FIN, item_name="Steel bottle", category="other", description="Silver steel water bottle left on a bench", location="Sports ground")
r = search("steel water bottle").json()["results"]
ok(any(x["title"] == "Silver water bottle" for x in r["lost"]) and any(x["title"] == "Steel bottle" for x in r["found"]), "finds lost and found reports")
ok(all(x["title"] != "Black wallet" for x in search("black wallet").json()["results"]["lost"]), "a lost item already handed back no longer shows up")
ok(search("account office").json()["results"]["queues"][0]["title"] == "Account Office", "finds queues")
ok(search("I want to kill myself").json()["safety_notice"] and "112" in search("I want to kill myself").json()["safety_notice"], "distress wording returns the care message")
g = search("xqzv wplk").json(); ok(g["services"] == [] and g["total"] == 0, "nonsense -> nothing found (no random guesses)")
ok(get("/api/ai/search/", S, data={"q": "hi"}).status_code == 400 and c.get("/api/ai/search/", data={"q": "fees help"}).status_code == 401, "validation and login required")

# ================================================================ INSIGHTS
print("\n== Admin insights")
from apps.blood.models import BloodRequest
from apps.donations.models import Donation
from apps.events.models import Event, EventRegistration
from apps.mess.models import FoodWasteLog
from apps.queues.models import QueueService, QueueToken
ok(get("/api/ai/insights/", S).status_code == 403 and get("/api/ai/insights/", TP).status_code == 403, "students and non-admin staff can't read insights")
ok(get("/api/ai/insights/", IADM).json()["insights"][0]["text"].startswith("There isn't enough activity"), "a brand-new college gets an honest 'not enough activity' message")

def cmp(cat, n_, **kw):
    for i in range(n_): Complaint.objects.create(reporter=out, college=nitm, title=f"{cat} {i}", description="x", category=cat, **kw)
cmp("water", 8, building="Tagore Bhawan", status="reported"); cmp("wifi", 3, location="Library"); cmp("furniture", 1)
Complaint.objects.filter(college=nitm, category="water").update(created_at=now - timedelta(days=2))
Complaint.objects.filter(pk__in=list(Complaint.objects.filter(college=nitm, category="water").values_list("pk", flat=True)[:2])).update(created_at=now - timedelta(days=10))
cmp("water", 2); Complaint.objects.filter(college=nitm, category="water", title__in=["water 0", "water 1"], created_at__gte=now - timedelta(days=1)).update(created_at=now - timedelta(days=40))
tot_water = Complaint.objects.filter(college=nitm, category="water", created_at__gte=now - timedelta(days=30)).count()
for cpl in Complaint.objects.filter(college=nitm, category="wifi"): Complaint.objects.filter(pk=cpl.pk).update(status="resolved", resolved_at=cpl.created_at + timedelta(hours=5))
judged = list(Complaint.objects.filter(college=nitm, created_at__gte=now - timedelta(days=30)))[:8]
for i, cpl in enumerate(judged): Complaint.objects.filter(pk=cpl.pk).update(ai_category=cpl.category if i < 6 else "other")
total = Complaint.objects.filter(college=nitm, created_at__gte=now - timedelta(days=30)).count()
for cat, k in (("accessories", 3), ("bags", 1)): [LostItem.objects.create(reporter=out, college=nitm, item_name=f"{cat} {i}", category=cat, location="x", lost_at=now) for i in range(k)]
d1 = Donation.objects.create(donor=out, college=nitm, title="A", category="books", pickup_location="x", status="collected", collected_at=now); Donation.objects.create(donor=out, college=nitm, title="B", category="books", pickup_location="x"); Donation.objects.create(donor=out, college=nitm, title="C", category="other", pickup_location="x")
for g_ in ("A+", "A+"): BloodRequest.objects.create(requester=out, college=nitm, blood_group_needed=g_)
FoodWasteLog.objects.create(college=nitm, date=timezone.localdate(), meal="dinner", prepared_servings=100, leftover_servings=40)
FoodWasteLog.objects.create(college=nitm, date=timezone.localdate(), meal="lunch", prepared_servings=100, leftover_servings=5)
svc = QueueService.objects.get(college=nitm, name="Account Office"); yday = timezone.localdate() - timedelta(days=1)
for i in range(5):
    t = QueueToken.objects.create(service=svc, user=out, queue_date=yday, number=i + 1, status="served")
    ts = timezone.make_aware(datetime.combine(yday, dtime(11, 15)))
    QueueToken.objects.filter(pk=t.pk).update(created_at=ts, called_at=ts + timedelta(minutes=25))
ev = Event.objects.create(college=nitm, organizer=nadm, title="Robotics Expo", venue="Hall", starts_at=now + timedelta(days=3), ends_at=now + timedelta(days=3, hours=2), type="event")
EventRegistration.objects.create(event=ev, user=out, status="registered", joined_at=now)

ins = get("/api/ai/insights/", NADM).json(); text = " | ".join(i["text"] for i in ins["insights"])
ok(f"Water is the most common problem: {tot_water} of {total} complaints" in text, f"top complaint category with its real share: “Water … {tot_water} of {total}”")
ok("from the previous period" in text, "trend versus the previous period")
ok("complaints have been open for more than 7 days" in text or "complaint has been open for more than 7 days" in text, "stale open complaints are flagged")
ok("Most reports come from Tagore Bhawan" in text, "top complaint location")
ok("resolved in 5.0 hours" in text, "average resolution time")
ok("agreed with the reporter's own choice 75%" in text and ins["sections"]["complaints"]["ai_agreement"]["percent"] == 75, "AI accuracy is measured against reporters' own choices (75%)")
ok("Accessories are the most commonly lost items (3 of 4 reports)" in text, "most commonly lost category")
ok("Books are the most donated resource (2 listings); 1 item reused" in text, "most donated resource (with correct singular/plural)")
ok("Dinner is highest at 40%" in text, "mess food waste by meal")
ok("Account Office is the busiest queue (5 tokens this week), peaking around 11am–12pm" in text, "queue peak hour")
ok("Average wait at Account Office is 25.0 minutes" in text, "slow queue is flagged")
ok("A+ is the most requested blood group (2 requests in 90 days); 2 requests are open" in text, "blood demand")
ok("Robotics Expo" in text, "most popular upcoming event")
ok(all(i["severity"] in ("info", "good", "warn") and i["section"] for i in ins["insights"]), "every insight has a section and severity")
ok(get("/api/ai/insights/?days=abc", NADM).status_code == 400 and get("/api/ai/insights/?days=9999", NADM).json()["period_days"] == 180 and get("/api/ai/insights/?days=1", NADM).json()["period_days"] == 7, "days parameter is validated and clamped")
ok("Tagore" not in " ".join(i["text"] for i in get("/api/ai/insights/", ADM).json()["insights"]), "an admin only ever sees their own college's data")
print("\nALL AI CHECKS PASSED")
