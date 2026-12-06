from datetime import timedelta

from django.core.exceptions import PermissionDenied, ValidationError
from django.db import transaction
from django.db.models import Q, Sum
from django.utils import timezone

from apps.mealshare.models import FoodShare
from .models import MEALS, WEEKDAYS, FoodWasteLog, MessFeedback, MessMenuItem, MessTiming
from apps.notifications.services import notify

STAFF_ROLES = {"mess_staff", "admin"}


def _role(user):
    p = getattr(user, "profile", None)
    return p.role.name if p else None


def is_staff(user) -> bool:
    return user.is_superuser or _role(user) in STAFF_ROLES


def is_resident(user) -> bool:
    p = getattr(user, "profile", None)
    return bool(p and p.is_hostel_resident and p.hostel_id)


def is_member(user) -> bool:
    return is_staff(user) or is_resident(user)


def require_staff(user):
    if not is_staff(user):
        raise PermissionDenied("Only mess staff or an administrator can do this.")


def require_resident(user):
    if not is_resident(user):
        raise PermissionDenied("Only hostel residents can do this.")


# ------------------------------------------------------------------------- menu
def _prefer_specific(rows, key):
    """rows: hostel-specific and college-wide entries; specific wins per key."""
    out = {}
    for r in sorted(rows, key=lambda r: r.hostel_id is not None):  # college-wide first, specific overwrites
        out[key(r)] = r
    return out


def week_menu(user):
    p = user.profile
    scope = Q(hostel__isnull=True) | Q(hostel_id=p.hostel_id) if p.hostel_id else Q(hostel__isnull=True)
    menu = _prefer_specific(MessMenuItem.objects.filter(Q(college=p.college) & scope), lambda r: (r.weekday, r.meal))
    timings = _prefer_specific(MessTiming.objects.filter(Q(college=p.college) & scope), lambda r: r.meal)

    now = timezone.localtime()
    today = now.weekday()
    days = []
    for wd, name in enumerate(WEEKDAYS):
        meals = {}
        for meal in MEALS:
            item, t = menu.get((wd, meal)), timings.get(meal)
            status = None
            if wd == today and t:
                status = "upcoming" if now.time() < t.start_time else "serving" if now.time() <= t.end_time else "over"
            meals[meal] = {
                "items": [x.strip() for x in (item.items.replace("\n", ",").split(",") if item else []) if x.strip()],
                "start": t.start_time.strftime("%H:%M") if t else None,
                "end": t.end_time.strftime("%H:%M") if t else None,
                "status": status,
            }
        days.append({"weekday": wd, "name": name, "is_today": wd == today, "meals": meals})
    return {"today": today, "days": days}


def editor_view(user, hostel):
    p = user.profile
    menu = MessMenuItem.objects.filter(college=p.college, hostel=hostel)
    timings = MessTiming.objects.filter(college=p.college, hostel=hostel)
    return {
        "menu": [{"weekday": m.weekday, "meal": m.meal, "items": m.items} for m in menu],
        "timings": [{"meal": t.meal, "start_time": t.start_time.strftime("%H:%M"), "end_time": t.end_time.strftime("%H:%M")} for t in timings],
    }


@transaction.atomic
def save_menu(user, hostel, menu_rows, timing_rows):
    require_staff(user)
    college = user.profile.college
    if hostel and hostel.college_id != college.id:
        raise ValidationError("That hostel belongs to a different college.")
    for r in menu_rows:
        items = r["items"].strip()
        existing = MessMenuItem.objects.filter(college=college, hostel=hostel, weekday=r["weekday"], meal=r["meal"]).first()
        if items and existing:
            existing.items = items
            existing.save(update_fields=["items"])
        elif items:
            MessMenuItem.objects.create(college=college, hostel=hostel, weekday=r["weekday"], meal=r["meal"], items=items)
        elif existing:
            existing.delete()
    for t in timing_rows:
        if t["end_time"] <= t["start_time"]:
            raise ValidationError(f"{t['meal'].title()}: the end time must be after the start time.")
        existing = MessTiming.objects.filter(college=college, hostel=hostel, meal=t["meal"]).first()
        if existing:
            existing.start_time, existing.end_time = t["start_time"], t["end_time"]
            existing.save(update_fields=["start_time", "end_time"])
        else:
            MessTiming.objects.create(college=college, hostel=hostel, **t)


# --------------------------------------------------------------------- feedback
def create_feedback(user, data: dict) -> MessFeedback:
    require_resident(user)
    p = user.profile
    today = timezone.localdate()
    kind = data["kind"]
    if kind == MessFeedback.KIND_FEEDBACK:
        if not data.get("meal"):
            raise ValidationError("Choose which meal you're rating.")
        if not data.get("rating") or not 1 <= data["rating"] <= 5:
            raise ValidationError("Give a rating between 1 and 5.")
        date = data.get("date") or today
        if date > today or date < today - timedelta(days=2):
            raise ValidationError("You can rate meals from today or the last two days.")
        if MessFeedback.objects.filter(user=user, kind="feedback", meal=data["meal"], date=date).exists():
            raise ValidationError("You've already rated that meal.")
    else:
        date = today
        if not data.get("category"):
            raise ValidationError("Choose a complaint category.")
        if len((data.get("comment") or "").strip()) < 10:
            raise ValidationError("Please describe the problem in a little more detail.")
    return MessFeedback.objects.create(
        user=user, college=p.college, hostel=p.hostel, kind=kind, meal=data.get("meal", ""), date=date,
        rating=data.get("rating") if kind == "feedback" else None,
        category=data.get("category", "") if kind == "complaint" else "", comment=data.get("comment", "").strip(),
    )


def respond_feedback(fb: MessFeedback, actor, status: str, response: str) -> MessFeedback:
    require_staff(actor)
    if actor.profile.college_id != fb.college_id and not actor.is_superuser:
        raise PermissionDenied("This belongs to a different college.")
    if fb.kind != MessFeedback.KIND_COMPLAINT:
        raise ValidationError("Only food complaints can be responded to.")
    fb.status, fb.response, fb.responded_by, fb.responded_at = status, response.strip(), actor, timezone.now()
    fb.save(update_fields=["status", "response", "responded_by", "responded_at"])
    notify(fb.user, "request_decision", f"The mess responded to your complaint ({fb.get_status_display().lower()})", fb.response,
           "/mess?tab=feedback", "high", f"mess-resp:{fb.id}:{fb.status}")
    return fb


def feedback_summary(college):
    since = timezone.localdate() - timedelta(days=7)
    rows = MessFeedback.objects.filter(college=college, kind="feedback", date__gte=since)
    per_meal = []
    for meal in MEALS:
        rs = list(rows.filter(meal=meal).values_list("rating", flat=True))
        per_meal.append({"meal": meal, "count": len(rs), "average": round(sum(rs) / len(rs), 2) if rs else None})
    return {
        "per_meal": per_meal,
        "open_complaints": MessFeedback.objects.filter(college=college, kind="complaint", status="open").count(),
    }


# ------------------------------------------------------------------------ waste
@transaction.atomic
def log_waste(user, data: dict, share: dict | None = None) -> FoodWasteLog:
    require_staff(user)
    p = user.profile
    hostel = data.get("hostel")
    if hostel and hostel.college_id != p.college_id:
        raise ValidationError("That hostel belongs to a different college.")
    if data["leftover_servings"] > data["prepared_servings"]:
        raise ValidationError("Leftover can't be more than what was prepared.")
    if data["date"] > timezone.localdate():
        raise ValidationError("You can't log waste for a future date.")

    shared, food_share = 0, None
    if share:
        shared = share["quantity_servings"]
        if shared < 1 or shared > data["leftover_servings"]:
            raise ValidationError("Servings shared to MealShare must be between 1 and the leftover amount.")
        if share["consume_before"] <= timezone.now():
            raise ValidationError("Consume-before time must be in the future.")
        food_share = FoodShare.objects.create(
            sharer=user, college=p.college, title=share["title"], description=share.get("description", ""),
            source="hostel_mess", food_type=share["food_type"], quantity_servings=shared,
            pickup_location=share["pickup_location"], consume_before=share["consume_before"],
        )
    return FoodWasteLog.objects.create(
        college=p.college, hostel=hostel, date=data["date"], meal=data["meal"], prepared_servings=data["prepared_servings"],
        leftover_servings=data["leftover_servings"], shared_servings=shared, food_share=food_share,
        note=data.get("note", ""), logged_by=user,
    )


def waste_summary(user, days=7):
    p = user.profile
    since = timezone.localdate() - timedelta(days=days - 1)
    qs = FoodWasteLog.objects.filter(college=p.college, date__gte=since)
    if not is_staff(user):
        qs = qs.filter(Q(hostel__isnull=True) | Q(hostel_id=p.hostel_id))
    t = qs.aggregate(prepared=Sum("prepared_servings"), leftover=Sum("leftover_servings"), shared=Sum("shared_servings"))
    prepared, leftover, shared = (t["prepared"] or 0), (t["leftover"] or 0), (t["shared"] or 0)
    wasted = max(0, leftover - shared)
    per_day = {}
    for log in qs:
        d = per_day.setdefault(str(log.date), {"date": str(log.date), "prepared": 0, "wasted": 0, "shared": 0})
        d["prepared"] += log.prepared_servings
        d["wasted"] += log.wasted_servings
        d["shared"] += log.shared_servings
    return {
        "days": days, "prepared": prepared, "leftover": leftover, "rescued_via_mealshare": shared, "wasted": wasted,
        "waste_percent": round(wasted / prepared * 100, 1) if prepared else None,
        "by_day": sorted(per_day.values(), key=lambda d: d["date"]),
    }
