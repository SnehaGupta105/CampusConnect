import os, sys, django, json
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.dev")
django.setup()
from django.conf import settings
if "sqlite" not in settings.DATABASES["default"]["ENGINE"]:
    raise SystemExit("Refusing to run: this script creates users and data. Point DB_ENGINE at a throwaway SQLite file first (see TESTING.md).")
from django.test import Client
from apps.accounts.models import User, Profile, Role
from apps.campuses.models import College, Department

c = Client(); J = "application/json"
bbdu = College.objects.get(code="BBDU"); nitm = College.objects.get(code="NITM")
d1 = Department.objects.filter(college=bbdu).first(); d2 = Department.objects.filter(college=nitm).first()
n = [0]
def mk(email, role, college=bbdu, d=d1):
    n[0] += 1
    u = User.objects.create_user(email=email, password="Str0ng!Pass")
    Profile.objects.create(user=u, full_name=email.split("@")[0].title(), phone="+919000000000", role=Role.objects.get(name=role),
        college=college, department=d, id_number=f"AB{n[0]}", verification_status="approved")
    r = c.post("/api/auth/login/", data={"email": email, "password": "Str0ng!Pass"}, content_type=J)
    return {"HTTP_AUTHORIZATION": "Bearer " + r.json()["access"]}
S1 = mk("sneha@x.com", "student"); S2 = mk("rahul@x.com", "student"); ACC = mk("acct@x.com", "account_office")
HOS = mk("hostel@x.com", "hostel_staff"); ADM = mk("admin@x.com", "admin"); OUT = mk("out@x.com", "student", nitm, d2)

def ok(cond, msg): assert cond, msg; print("ok  -", msg)
def sug(q, H=S1): r = c.post("/api/accessbridge/suggest/", data={"query": q}, content_type=J, **H); assert r.status_code == 200, r.content; return r.json()
def top(q): return sug(q)["suggestions"][0]

# ---- the three examples from the spec
t = top("I am having a problem paying my semester fee.")
ok(t["id"] == "fees" and [s["label"] for s in t["steps"]] == ["Account Office", "Digital Queue", "Fee Support"], "fee problem -> Account Office > Digital Queue > Fee Support")
t = top("I need CSE books.")
ok(t["id"] == "resources" and [s["label"] for s in t["steps"]] == ["Donation Hub", "Available Books"] and t["path"] == "/donations?category=books", "CSE books -> Donation Hub > Available Books")
t = top("My hostel water supply is not working.")
ok(t["id"] == "maintenance" and [s["label"] for s in t["steps"]] == ["CampusFix", "Hostel Maintenance"] and t["path"].endswith("category=hostel_maintenance"), "hostel water -> CampusFix > Hostel Maintenance")
ok(top("I need to talk to someone about fees.")["id"] == "fees", "smart-search example: 'talk to someone about fees' -> fees")

# ---- other routing
cases = {
    "Black wallet lost near library": "lost", "I found a phone near the canteen": "found", "I need A+ blood urgently": "blood",
    "I'm hungry and have no food": "food", "How do I get an internship?": "placement", "Question about hostel room allotment": "hostel",
    "My attendance is short, what about the exam": "academic", "the wifi is down in classroom": "maintenance",
    "I'm being harassed by seniors": "wellbeing", "standing in a long queue for token": "queue",
}
for q, expected in cases.items():
    got = top(q); ok(got["id"] == expected, f"'{q}' -> {expected} (got {got['id']})")
ok(top("the wifi is down in classroom")["path"].endswith("category=wifi"), "wifi issue pre-fills the wifi category")
ok(top("I want to donate blood")["path"] == "/blood", "donate blood -> donor registration, not request form")
ok("water" in top("no water in hostel tap")["matched_terms"], "suggestion explains which words matched")
g = sug("asdf qwerty zzz")["suggestions"][0]; ok(g["id"] == "general", "gibberish -> general support fallback, not a random guess")
ok(sug("I need CSE books.")["method"] == "keyword-matching", "API is honest that this is keyword matching")
ok(c.post("/api/accessbridge/suggest/", data={"query": "hi"}, content_type=J, **S1).status_code == 400, "too-short query rejected")

# ---- crisis handling
r = sug("I want to kill myself")
ok(r["safety_notice"] and "112" in r["safety_notice"] and r["suggestions"][0]["id"] == "wellbeing", "crisis phrase -> safety notice + wellbeing route first")
ok(sug("I'm stressed about exams")["safety_notice"] is None, "ordinary stress does NOT trigger the crisis notice")

# ---- faqs + directory
ok(any("extra food" in f["question"] for f in sug("how do I share extra food")["faqs"]), "FAQ matched by overlap")
ok(any(d["name"] == "Account Office" for d in sug("account office")["directory"]), "directory entry matched")
ok(len(c.get("/api/accessbridge/faqs/?category=wellbeing", **S1).json()) == 1, "FAQ category filter")
ok(all(d["phone"] == "" for d in c.get("/api/accessbridge/directory/", **S1).json()), "seeded directory has no invented phone numbers")
ok(len(c.get("/api/accessbridge/directory/?search=library", **S1).json()) == 1, "directory search")
ok(len(c.get("/api/accessbridge/faqs/", **OUT).json()) > 0 and c.get("/api/accessbridge/faqs/", **OUT).json()[0]["id"] not in [f["id"] for f in c.get("/api/accessbridge/faqs/", **S1).json()], "FAQs are per-college")

# ---- support requests: anonymity + routing + permissions
def mkreq(H, **kw):
    body = {"category": "fees", "subject": "Fee installment", "message": "I cannot pay the full fee this semester.", "is_anonymous": False}; body.update(kw)
    return c.post("/api/accessbridge/support/", data=body, content_type=J, **H)
anon = mkreq(S1, is_anonymous=True); named = mkreq(S2, subject="Scholarship status")
ok(anon.status_code == 201 and named.status_code == 201, "support requests created")
ok(c.post("/api/accessbridge/support/", data={"category": "fees", "subject": "x", "message": "short"}, content_type=J, **S1).status_code == 400, "vague/short request rejected")
rows = {r["subject"]: r for r in c.get("/api/accessbridge/support/", **ACC).json()["results"]}
ok(rows["Fee installment"]["requester_name"] == "Anonymous", "Account Office sees the anonymous request as 'Anonymous'")
blob = json.dumps(rows["Fee installment"]).lower()
ok("sneha" not in blob and "x.com" not in blob, "anonymous request JSON contains no name or email of the sender")
ok(rows["Scholarship status"]["requester_name"] == "Rahul", "non-anonymous request shows the sender's name")
ok(len(c.get("/api/accessbridge/support/", **HOS).json()["results"]) == 0, "hostel staff do not see fee requests")
ok(len(c.get("/api/accessbridge/support/", **ADM).json()["results"]) == 2, "admin sees all requests in the college")
ok(len(c.get("/api/accessbridge/support/", **S1).json()["results"]) == 1, "student sees only their own")
ok(len(c.get("/api/accessbridge/support/", **OUT).json()["results"]) == 0, "other college sees nothing")
aid = anon.json()["id"]
ok(c.get(f"/api/accessbridge/support/{aid}/", **S2).status_code == 404, "another student cannot open someone's request")
ok(c.post(f"/api/accessbridge/support/{aid}/respond/", data={"response": "We can help."}, content_type=J, **HOS).status_code == 404, "wrong office cannot even reach the request")
ok(c.post(f"/api/accessbridge/support/{aid}/respond/", data={"response": "hi"}, content_type=J, **S1).status_code == 403, "student cannot respond (even to own request)")
r = c.post(f"/api/accessbridge/support/{aid}/respond/", data={"response": "Please visit us with your fee receipt; we can split it into two installments.", "status": "resolved"}, content_type=J, **ACC)
ok(r.status_code == 200 and r.json()["status"] == "resolved" and r.json()["can_respond"] is False, "Account Office responds and resolves")
mine = c.get(f"/api/accessbridge/support/{aid}/", **S1).json()
ok(mine["response"].startswith("Please visit") and mine["mine"] is True and mine["requester_name"] == "You", "sender sees the reply on their anonymous request")
ok(c.post("/api/accessbridge/support/", data={"category": "wellbeing", "subject": "Need help", "message": "I feel like I want to die and cannot cope", "is_anonymous": True}, content_type=J, **S2).json()["safety_notice"], "crisis wording in a support request returns the safety notice")
ok(len(c.get("/api/accessbridge/support/?status=open", **ADM).json()["results"]) == 2, "status filter works")
ok(len(c.get("/api/accessbridge/categories/", **S1).json()) == 7, "categories endpoint")
print("\nALL ACCESSBRIDGE CHECKS PASSED")
