"""Numbers behind the admin dashboard. Everything is scoped to ONE college and computed from live data."""
from collections import Counter
from datetime import timedelta

from django.utils import timezone

from apps.accounts.models import Profile, User
from apps.blood.models import BloodRequest
from apps.complaints.models import Complaint
from apps.donations.models import Donation
from apps.lost_found.models import FoundItem, LostItem
from apps.mealshare.models import FoodRequest, FoodShare
from apps.queues.models import QueueService, QueueToken

OPEN_COMPLAINT = ["reported", "assigned", "in_progress"]
DONE_COMPLAINT = ["resolved", "user_verified", "closed"]
CATEGORY_LABELS = dict(Complaint.CATEGORY_CHOICES)


def _day(dt):
    return timezone.localtime(dt).date()


def _series(days, **streams):
    """streams: name -> iterable of datetimes. Returns zero-filled [{date, <name>: n, ...}] for the last `days` days."""
    today = timezone.localdate()
    dates = [today - timedelta(days=i) for i in range(days - 1, -1, -1)]
    counters = {k: Counter(_day(d) for d in v if d) for k, v in streams.items()}
    return [{"date": d.isoformat(), **{k: c.get(d, 0) for k, c in counters.items()}} for d in dates]


def overview(college, days=30):
    now = timezone.now()
    since = now - timedelta(days=days)
    profiles = Profile.objects.filter(college=college)
    total_users = profiles.count()
    active_users = User.objects.filter(profile__college=college, is_active=True, last_login__gte=now - timedelta(days=30)).count()
    pending = profiles.filter(verification_status="pending").count()

    complaints = Complaint.objects.filter(college=college)
    open_c = complaints.filter(status__in=OPEN_COMPLAINT).count()
    resolved_c = complaints.filter(status__in=DONE_COMPLAINT).count()
    c_period = complaints.filter(created_at__gte=since)

    donations = Donation.objects.filter(college=college)
    shares = FoodShare.objects.filter(college=college)
    food_done = FoodRequest.objects.filter(food_share__college=college, status="completed")
    servings = sum(r.food_share.quantity_servings for r in food_done.select_related("food_share"))
    blood = BloodRequest.objects.filter(college=college)
    lost, found = LostItem.objects.filter(college=college), FoundItem.objects.filter(college=college)

    today = timezone.localdate()
    services = QueueService.objects.filter(college=college, is_active=True)
    busy = QueueToken.objects.filter(service__in=services, queue_date=today, status__in=["waiting", "serving"]).values("service").distinct().count()
    tokens = QueueToken.objects.filter(service__college=college, created_at__gte=since).select_related("service")

    kpis = [
        {"key": "total_users", "label": "Total users", "value": total_users, "hint": f"{profiles.filter(role__name='student').count()} students", "link": "/admin/users"},
        {"key": "active_users", "label": "Active users", "value": active_users, "hint": "signed in, last 30 days", "link": "/admin/users"},
        {"key": "open_complaints", "label": "Open complaints", "value": open_c, "hint": f"{c_period.count()} new in {days} days", "tone": "warn" if open_c else "good", "link": "/campus-fix"},
        {"key": "resolved_complaints", "label": "Resolved complaints", "value": resolved_c, "hint": "resolved, verified or closed", "tone": "good", "link": "/campus-fix"},
        {"key": "donation_items", "label": "Donation items", "value": donations.count(), "hint": f"{donations.filter(status='available').count()} available now", "link": "/donations"},
        {"key": "food_shared", "label": "Food shared", "value": food_done.count(), "hint": f"{servings} servings via MealShare", "link": "/mealshare"},
        {"key": "blood_requests", "label": "Blood requests", "value": blood.count(), "hint": f"{blood.filter(status='open').count()} open now", "tone": "warn" if blood.filter(status="open").exists() else None, "link": "/blood"},
        {"key": "lost_found", "label": "Lost & found reports", "value": lost.count() + found.count(), "hint": f"{lost.count()} lost · {found.count()} found", "link": "/lost-found"},
        {"key": "active_queues", "label": "Active queues", "value": busy, "hint": f"of {services.count()} offices, right now", "link": "/queue"},
        {"key": "pending_verifications", "label": "Pending verifications", "value": pending, "hint": "staff accounts awaiting approval", "tone": "warn" if pending else "good", "link": "/admin/verifications"},
    ]

    cat = Counter(c_period.values_list("category", flat=True))
    by_hour = Counter(timezone.localtime(t).hour for t in tokens.values_list("created_at", flat=True))
    by_service = Counter(t.service.name for t in tokens)
    return {
        "period_days": days, "generated_at": now.isoformat(), "kpis": kpis,
        "users_by_role": dict(Counter(profiles.values_list("role__name", flat=True))),
        "charts": {
            "complaint_trend": _series(days, created=c_period.values_list("created_at", flat=True),
                                       resolved=complaints.filter(resolved_at__gte=since).values_list("resolved_at", flat=True)),
            "complaint_categories": [{"key": k, "label": CATEGORY_LABELS.get(k, k), "count": n} for k, n in cat.most_common()],
            "queue_usage": {
                "by_day": _series(days, tokens=tokens.values_list("created_at", flat=True)),
                "by_hour": [{"hour": h, "tokens": by_hour.get(h, 0)} for h in range(24)],
                "by_service": [{"service": s, "tokens": n} for s, n in by_service.most_common()],
            },
            "donation_activity": _series(days, listed=donations.filter(created_at__gte=since).values_list("created_at", flat=True),
                                         collected=donations.filter(collected_at__gte=since).values_list("collected_at", flat=True)),
            "food_activity": _series(days, listed=shares.filter(created_at__gte=since).values_list("created_at", flat=True),
                                     picked_up=food_done.filter(updated_at__gte=since).values_list("updated_at", flat=True)),
            "signups": _series(days, registrations=User.objects.filter(profile__college=college, date_joined__gte=since).values_list("date_joined", flat=True)),
        },
    }
