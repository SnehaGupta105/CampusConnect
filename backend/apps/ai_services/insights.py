"""
Admin insights: turns the platform's own data into a handful of plain-language
findings plus the numbers behind them. Rule-based "generated insights" — each
sentence is produced from a real count, nothing is invented.
"""
from collections import Counter
from datetime import timedelta

from django.db.models import Avg, Count, F, Sum
from django.utils import timezone

from apps.blood.models import BloodRequest
from apps.complaints.models import Complaint
from apps.donations.models import Donation
from apps.events.models import Event
from apps.lost_found.models import ClaimRequest, FoundItem, LostItem
from apps.mealshare.models import FoodRequest
from apps.mess.models import FoodWasteLog
from apps.queues.models import QueueService, QueueToken

CAT = dict(Complaint.CATEGORY_CHOICES)


def _pct(n, total):
    return round(100 * n / total) if total else 0


def _trend(cur, prev):
    if prev == 0:
        return "" if cur == 0 else " (nothing to compare with in the previous period)"
    d = cur - prev
    return f", {'up' if d > 0 else 'down'} {abs(d)} from the previous period" if d else ", the same as the previous period"


def _hour_label(h):
    f = lambda x: f"{x % 12 or 12}{'am' if x % 24 < 12 else 'pm'}"
    return f"{f(h)}–{f(h + 1)}"


def build(college, days=30) -> dict:
    now = timezone.now()
    cur_start, prev_start = now - timedelta(days=days), now - timedelta(days=2 * days)
    insights, sections = [], {}

    def add(section, severity, text):
        insights.append({"section": section, "severity": severity, "text": text})

    # ------------------------------------------------------------ complaints
    cur = Complaint.objects.filter(college=college, created_at__gte=cur_start)
    prev_qs = Complaint.objects.filter(college=college, created_at__gte=prev_start, created_at__lt=cur_start)
    prev_n = prev_qs.count()
    total = cur.count()
    by_cat = Counter(cur.values_list("category", flat=True))
    prev_cat = Counter(prev_qs.values_list("category", flat=True))
    places = Counter((b or l).strip().lower() for b, l in cur.values_list("building", "location") if (b or l).strip())
    sections["complaints"] = {
        "total": total,
        "by_category": [{"key": k, "label": CAT.get(k, k), "count": n, "percent": _pct(n, total)} for k, n in by_cat.most_common()],
        "top_locations": [{"place": p.title(), "count": n} for p, n in places.most_common(5)],
        "by_status": dict(Counter(cur.values_list("status", flat=True))),
    }
    if total:
        add("complaints", "info", f"{total} complaint{'s' if total != 1 else ''} in the last {days} days{_trend(total, prev_n)}.")
        top, n = by_cat.most_common(1)[0]
        add("complaints", "warn" if _pct(n, total) >= 40 and total >= 5 else "info",
            f"{CAT.get(top, top)} is the most common problem: {n} of {total} complaints ({_pct(n, total)}%){_trend(n, prev_cat.get(top, 0))}.")
        if places and places.most_common(1)[0][1] >= 2:
            p, n = places.most_common(1)[0]
            add("complaints", "info", f"Most reports come from {p.title()} ({n}).")
    old_open = Complaint.objects.filter(college=college, status__in=["reported", "assigned", "in_progress"], created_at__lt=now - timedelta(days=7)).count()
    if old_open:
        add("complaints", "warn", f"{old_open} complaint{'s have' if old_open != 1 else ' has'} been open for more than 7 days.")
    elif total:
        add("complaints", "good", "No complaint has been open for more than 7 days.")
    resolved = Complaint.objects.filter(college=college, resolved_at__isnull=False, created_at__gte=prev_start)
    if resolved.exists():
        hrs = resolved.aggregate(a=Avg(F("resolved_at") - F("created_at")))["a"].total_seconds() / 3600
        add("complaints", "info", f"Complaints are resolved in {round(hrs / 24, 1)} days on average." if hrs >= 48 else f"Complaints are resolved in {round(hrs, 1)} hours on average.")
    judged = Complaint.objects.filter(college=college, used_ai_suggestion=False, created_at__gte=now - timedelta(days=90)).exclude(ai_category="")
    m = judged.count()
    if m >= 5:
        agree = judged.filter(category=F("ai_category")).count()
        sections["complaints"]["ai_agreement"] = {"percent": _pct(agree, m), "sample": m}
        add("complaints", "info", f"The smart categoriser agreed with the reporter's own choice {_pct(agree, m)}% of the time ({m} complaints where the suggestion wasn't used).")

    # ------------------------------------------------------------ lost & found
    lost = LostItem.objects.filter(college=college, created_at__gte=cur_start)
    lost_cat = Counter(lost.values_list("category", flat=True))
    returned = ClaimRequest.objects.filter(found_item__college=college, status="completed").count()
    sections["lost_found"] = {"lost_reports": lost.count(), "by_category": [{"label": k, "count": n} for k, n in lost_cat.most_common()],
                              "items_returned_all_time": returned, "open_found": FoundItem.objects.filter(college=college, status__in=["open", "matched"]).count()}
    if lost.count():
        k, n = lost_cat.most_common(1)[0]
        add("lost_found", "info", f"{k.replace('_', ' ').title()} are the most commonly lost items ({n} of {lost.count()} reports).")
    if returned:
        add("lost_found", "good", f"{returned} items have been returned to their owners through ReConnect." if returned != 1
            else "1 item has been returned to its owner through ReConnect.")

    # ------------------------------------------------------------ donations & food
    don = Donation.objects.filter(college=college, created_at__gte=cur_start)
    don_cat = Counter(don.values_list("category", flat=True))
    reused = Donation.objects.filter(college=college, status="collected", collected_at__gte=cur_start).count()
    sections["donations"] = {"listed": don.count(), "reused": reused, "by_category": [{"label": k, "count": n} for k, n in don_cat.most_common()]}
    if don.count():
        k, n = don_cat.most_common(1)[0]
        add("donations", "good" if reused else "info",
            f"{k.title()} are the most donated resource ({n} listing{'s' if n != 1 else ''}); {reused} item{'s' if reused != 1 else ''} reused in the period.")
    shared = FoodRequest.objects.filter(food_share__college=college, status="completed", updated_at__gte=cur_start)
    servings = sum(r.food_share.quantity_servings for r in shared.select_related("food_share"))
    waste = FoodWasteLog.objects.filter(college=college, date__gte=timezone.localdate() - timedelta(days=days))
    t = waste.aggregate(p=Sum("prepared_servings"), l=Sum("leftover_servings"), s=Sum("shared_servings"))
    prepared, wasted = (t["p"] or 0), max(0, (t["l"] or 0) - (t["s"] or 0))
    per_meal = {}
    for lg in waste:
        d = per_meal.setdefault(lg.meal, [0, 0]); d[0] += lg.prepared_servings; d[1] += lg.wasted_servings
    sections["food"] = {"meals_shared": shared.count(), "servings_shared": servings, "prepared": prepared, "wasted": wasted,
                        "waste_percent": _pct(wasted, prepared) if prepared else None,
                        "by_meal": [{"meal": m, "waste_percent": _pct(w, p)} for m, (p, w) in per_meal.items() if p]}
    if shared.count():
        add("food", "good", f"{servings} servings of surplus food were shared through MealShare ({shared.count()} pickups).")
    if prepared:
        worst = max(sections["food"]["by_meal"], key=lambda x: x["waste_percent"]) if sections["food"]["by_meal"] else None
        add("food", "warn" if _pct(wasted, prepared) >= 15 else "good",
            f"Mess food waste is {_pct(wasted, prepared)}% of what was prepared" + (f"; {worst['meal'].title()} is highest at {worst['waste_percent']}%." if worst else "."))

    # ------------------------------------------------------------ queues
    week = now - timedelta(days=7)
    qrows = []
    for svc in QueueService.objects.filter(college=college, is_active=True):
        toks = QueueToken.objects.filter(service=svc, created_at__gte=week)
        n = toks.count()
        if not n:
            continue
        hours = Counter(timezone.localtime(c).hour for c in toks.values_list("created_at", flat=True))
        peak, _peak_n = hours.most_common(1)[0]
        waits = [(t.called_at - t.created_at).total_seconds() / 60 for t in toks.filter(called_at__isnull=False)]
        qrows.append({"service": svc.name, "tokens": n, "peak_hour": peak, "peak_label": _hour_label(peak),
                      "avg_wait_minutes": round(sum(waits) / len(waits), 1) if waits else None})
    qrows.sort(key=lambda r: r["tokens"], reverse=True)
    sections["queues"] = qrows
    if qrows:
        q = qrows[0]
        add("queues", "info", f"{q['service']} is the busiest queue ({q['tokens']} tokens this week), peaking around {q['peak_label']}.")
        slow = [r for r in qrows if r["avg_wait_minutes"] and r["avg_wait_minutes"] >= 20]
        if slow:
            add("queues", "warn", f"Average wait at {slow[0]['service']} is {slow[0]['avg_wait_minutes']} minutes.")

    # ------------------------------------------------------------ blood & events
    quarter = now - timedelta(days=90)
    groups = Counter(BloodRequest.objects.filter(college=college, created_at__gte=quarter).values_list("blood_group_needed", flat=True))
    open_blood = BloodRequest.objects.filter(college=college, status="open").count()
    sections["blood"] = {"open_requests": open_blood, "most_requested": [{"group": g, "count": n} for g, n in groups.most_common(3)]}
    if groups:
        g, n = groups.most_common(1)[0]
        add("blood", "warn" if open_blood else "info",
            f"{g} is the most requested blood group ({n} requests in 90 days); {open_blood} request{'s are' if open_blood != 1 else ' is'} open right now.")
    upcoming = Event.objects.filter(college=college, status="scheduled", ends_at__gte=now)
    popular = upcoming.annotate(n=Count("registrations")).order_by("-n").first()
    sections["events"] = {"upcoming": upcoming.count()}
    if upcoming.count():
        add("events", "info", f"{upcoming.count()} upcoming event{'s' if upcoming.count() != 1 else ''}"
            + (f"; “{popular.title}” has the most registrations ({popular.n})." if popular and popular.n else "."))

    if not insights:
        add("general", "info", "There isn't enough activity yet to generate insights.")
    return {"period_days": days, "generated_at": now.isoformat(), "insights": insights, "sections": sections}
