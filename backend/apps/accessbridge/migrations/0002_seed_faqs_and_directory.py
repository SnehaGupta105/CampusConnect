from django.db import migrations

# Sample content describing how CampusConnect itself works. It is accurate
# for this platform and editable per college in the Django admin. No phone
# numbers or emails are seeded — colleges add their real contact details.
FAQS = [
    ("other", "How do I report a broken light, no water, or a Wi-Fi problem?",
     "Open Campus Fix, choose Report an issue, pick a category and describe it. Maintenance staff are assigned "
     "to it and you can follow progress and confirm when it has been fixed."),
    ("fees", "How can I avoid standing in line at the Account Office?",
     "Take a virtual token in Digital Queue. You'll see your token number, who is being served now and an "
     "estimated wait, and you can cancel your token at any time."),
    ("other", "I lost something on campus. What should I do?",
     "Report it in ReConnect. If someone has reported a similar found item you'll see a possible match, and the "
     "finder checks your proof of ownership before handing it over."),
    ("other", "Who can see my contact details when I donate blood or an item?",
     "Nobody sees your phone number or email in public listings. For blood, your name and phone number are "
     "shared only with the requester, and only when you choose to respond to their request."),
    ("wellbeing", "Can I ask for help without anyone knowing it's me?",
     "Yes. When you send a support request you can choose to stay anonymous, and the staff who answer won't see "
     "your name. You can still read their reply under your own requests. A platform administrator with direct "
     "database access could technically trace a request, so for anything urgent or very sensitive please also "
     "speak to a counsellor or someone you trust."),
    ("hostel", "Why can't I see the Hostel and Mess sections?",
     "Those sections are shown only to hostel residents. You can update your hostel details from your Profile."),
    ("other", "Why can't I log in as faculty or staff yet?",
     "Faculty and staff accounts must be approved by a Campus Administrator after you register. You'll receive "
     "an email once your account has been approved."),
    ("mess", "How do I share extra food instead of wasting it?",
     "Use MealShare: post what you have, how many servings, where to collect it and a consume-before time. "
     "Listings expire automatically after that time."),
]

DIRECTORY = [
    ("Account Office", "fees", "Fees, receipts and scholarships.", "/queue"),
    ("T&P Cell", "placement", "Training & placement, drives and internships.", "/queue"),
    ("Hostel Office", "hostel", "Rooms, leave and hostel paperwork.", "/queue"),
    ("Student Help Desk", "other", "General student queries.", "/queue"),
    ("Department Office", "academic", "Attendance, exams, certificates and records.", "/queue"),
    ("Library", "other", "Issue, return and library membership.", "/queue"),
]


def seed(apps, schema_editor):
    College = apps.get_model("campuses", "College")
    FAQ = apps.get_model("accessbridge", "FAQ")
    DirectoryEntry = apps.get_model("accessbridge", "DirectoryEntry")
    for college in College.objects.all():
        for category, q, a in FAQS:
            FAQ.objects.get_or_create(college=college, question=q, defaults={"category": category, "answer": a})
        for name, category, desc, route in DIRECTORY:
            DirectoryEntry.objects.get_or_create(
                college=college, name=name, defaults={"category": category, "description": desc, "route_path": route}
            )


def unseed(apps, schema_editor):
    apps.get_model("accessbridge", "FAQ").objects.filter(question__in=[f[1] for f in FAQS]).delete()
    apps.get_model("accessbridge", "DirectoryEntry").objects.filter(name__in=[d[0] for d in DIRECTORY]).delete()


class Migration(migrations.Migration):
    dependencies = [("accessbridge", "0001_initial"), ("campuses", "0003_seed_departments")]
    operations = [migrations.RunPython(seed, unseed)]
