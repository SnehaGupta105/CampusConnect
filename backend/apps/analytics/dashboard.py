"""Real data for each user's dashboard (replaces the Phase 2 placeholders)."""
from datetime import timedelta

from django.utils import timezone

from apps.announcements.models import Announcement
from apps.blood.models import BloodRequest
from apps.blood.services import compatible_donor_groups
from apps.complaints.models import Complaint
from apps.donations.models import Donation, DonationRequest
from apps.events.models import Event, EventRegistration
from apps.hostel.models import LeaveRequest, RoomRequest
from apps.lost_found.models import LostItem
from apps.mealshare.models import FoodRequest
from apps.mess.models import MessFeedback
from apps.queues import services as queue_services
from apps.queues.models import QueueService, QueueToken

TONE = {"reported": "warning", "pending": "warning", "assigned": "brand", "in_progress": "brand", "approved": "brand",
        "matched": "brand", "resolved": "success", "open": "neutral", "registered": "success", "waitlisted": "warning", "waiting": "warning",
        "serving": "success"}


def _activity(user):
    items = []
    for t in QueueToken.objects.filter(user=user, status__in=["waiting", "serving"], queue_date=timezone.localdate()).select_related("service"):
        ahead = queue_services.people_ahead(t)
        items.append({"kind": "queue", "label": f"Token {t.label} · {t.service.name}", "status": "Your turn!" if t.status == "serving" else f"{ahead} ahead",
                      "tone": TONE[t.status], "link": "/queue"})
    for c in Complaint.objects.filter(reporter=user, status__in=["reported", "assigned", "in_progress", "resolved"]).order_by("-updated_at")[:3]:
        items.append({"kind": "complaint", "label": c.title, "status": c.get_status_display(), "tone": TONE[c.status], "link": f"/campus-fix/{c.id}"})
    for i in LostItem.objects.filter(reporter=user, status__in=["open", "matched"]).order_by("-created_at")[:2]:
        items.append({"kind": "lost", "label": f"Lost: {i.item_name}", "status": "Possible match" if i.status == "matched" else "Searching", "tone": TONE[i.status], "link": f"/lost-found/lost/{i.id}"})
    for r in DonationRequest.objects.filter(requester=user, status__in=["pending", "approved"]).select_related("donation")[:2]:
        items.append({"kind": "donation", "label": f"Requested: {r.donation.title}", "status": r.get_status_display(), "tone": TONE[r.status], "link": f"/donations/{r.donation_id}"})
    for r in FoodRequest.objects.filter(requester=user, status__in=["pending", "approved"]).select_related("food_share")[:2]:
        items.append({"kind": "food", "label": f"Food: {r.food_share.title}", "status": r.get_status_display(), "tone": TONE[r.status], "link": f"/mealshare/{r.food_share_id}"})
    for r in LeaveRequest.objects.filter(user=user, status="pending")[:1]:
        items.append({"kind": "leave", "label": f"Leave request · {r.get_leave_type_display()}", "status": "Pending", "tone": "warning", "link": "/hostel?tab=leave"})
    for r in EventRegistration.objects.filter(user=user, status__in=["registered", "waitlisted"], event__status="scheduled", event__starts_at__gte=timezone.now()).select_related("event").order_by("event__starts_at")[:2]:
        items.append({"kind": "event", "label": r.event.title, "status": timezone.localtime(r.event.starts_at).strftime("%a %d %b"), "tone": TONE[r.status], "link": f"/events/{r.event_id}"})
    return items[:8]


def _stats(user, p):
    role, college, today = p.role.name, p.college, timezone.localdate()
    stats = {}
    ops = [s for s in QueueService.objects.filter(college=college, is_active=True) if queue_services.can_operate(user, s)]
    if ops:
        waiting = QueueToken.objects.filter(service__in=ops, queue_date=today, status="waiting").count()
        served = QueueToken.objects.filter(service__in=ops, queue_date=today, status="served").count()
        avgs = [queue_services.avg_service_minutes(s) for s in ops]
        stats["queue_overview"] = {"Queues you run": len(ops), "Waiting now": waiting, "Served today": served,
                                   "Est. wait": f"{waiting * round(sum(avgs) / len(avgs))} min" if avgs else "—"}
    if role in ("hostel_staff", "admin"):
        stats["hostel_overview"] = {"Pending leave": LeaveRequest.objects.filter(college=college, status="pending").count(),
                                    "Pending room requests": RoomRequest.objects.filter(college=college, status="pending").count(),
                                    "Notices this week": Announcement.objects.filter(college=college, type="hostel", is_active=True, created_at__gte=timezone.now() - timedelta(days=7)).count()}
    if role in ("mess_staff", "admin"):
        stats["mess_overview"] = {"Feedback today": MessFeedback.objects.filter(college=college, kind="feedback", date=today).count(),
                                  "Open complaints": MessFeedback.objects.filter(college=college, kind="complaint", status="open").count()}
    if role in ("maintenance_staff", "hostel_staff"):
        mine = Complaint.objects.filter(assigned_to=user)
        stats["assigned_issues"] = {"Assigned to you": mine.filter(status__in=["assigned", "in_progress"]).count(),
                                    "Resolved today": mine.filter(resolved_at__date=today).count(),
                                    "Unassigned in college": Complaint.objects.filter(college=college, status="reported").count()}
    if role == "tp_cell":
        drives = Event.objects.filter(college=college, type="placement", status="scheduled", ends_at__gte=timezone.now())
        stats["placement_pipeline"] = {"Upcoming drives": drives.count(),
                                      "Registered students": EventRegistration.objects.filter(event__in=drives, status="registered").count()}
    if role == "admin":
        from . import metrics
        k = {x["key"]: x["value"] for x in metrics.overview(college, 7)["kpis"]}
        stats["platform_overview"] = {"Total users": k["total_users"], "Open complaints": k["open_complaints"], "Pending verifications": k["pending_verifications"]}
    return stats


def _suggestions(user, p):
    college, out = p.college, []

    def add(text, link):
        out.append({"text": text, "link": link})

    try:  # quietest office right now
        snaps = [(s, queue_services.snapshot(s)) for s in QueueService.objects.filter(college=college, is_active=True, status="open")]
        busy = [(s, sn) for s, sn in snaps if sn["waiting_count"] > 0]
        if busy:
            s, sn = min(busy, key=lambda x: x[1]["estimated_wait_minutes"])
            add(f"{s.name} currently has an estimated {sn['estimated_wait_minutes']}-minute wait — the shortest of the offices with a queue.", "/queue")
        elif snaps:
            add(f"No one is waiting at {snaps[0][0].name} right now — a good time to visit.", "/queue")
    except Exception:  # noqa: BLE001
        pass
    if p.is_hostel_resident and p.hostel:
        n = Complaint.objects.filter(college=college, status__in=["reported", "assigned", "in_progress"], building__icontains=p.hostel.name).count()
        if n:
            add(f"Your hostel has {n} unresolved maintenance issue{'s' if n != 1 else ''} reported.", "/campus-fix")
    avail = Donation.objects.filter(college=college, status="available").exclude(donor=user)
    if avail.exists():
        books = avail.filter(category="books").count()
        add(f"{books} book{'s are' if books != 1 else ' is'} available in the Donation Hub." if books
            else f"{avail.count()} item{'s are' if avail.count() != 1 else ' is'} available in the Donation Hub.", "/donations?category=books" if books else "/donations")
    donor = getattr(user, "blood_donor_profile", None)
    if donor and donor.is_available:
        groups = [g for g in "A+ A- B+ B- AB+ AB- O+ O-".split() if donor.blood_group in compatible_donor_groups(g)]
        n = BloodRequest.objects.filter(college=college, status="open", blood_group_needed__in=groups).exclude(requester=user).count()
        if n:
            add(f"{n} open blood request{'s' if n != 1 else ''} you could help with.", "/blood")
    nxt = Event.objects.filter(college=college, status="scheduled", starts_at__gte=timezone.now(), starts_at__lte=timezone.now() + timedelta(days=5)).exclude(registrations__user=user).order_by("starts_at").first()
    if nxt:
        add(f"“{nxt.title}” starts {timezone.localtime(nxt.starts_at):%A} — you haven't registered.", f"/events/{nxt.id}")
    return out[:4]


def summary(user):
    p = user.profile
    return {"activity": _activity(user), "stats": _stats(user, p), "suggestions": _suggestions(user, p)}
