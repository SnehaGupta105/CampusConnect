"""
Smart search: one natural-language box that finds (a) the right campus SERVICE
for the problem and (b) matching live content the user is allowed to see.
Ranking is TF-IDF similarity (see text.py). Queries are never stored.
"""
from django.utils import timezone

from apps.accessbridge import recommender
from apps.accessbridge.models import FAQ, DirectoryEntry
from apps.announcements import services as ann_services
from apps.donations.models import Donation
from apps.events.models import Event
from apps.lost_found.models import FoundItem, LostItem
from apps.mealshare.models import FoodShare
from apps.queues.models import QueueService
from .text import search_scores

MIN_SCORE = 0.18
PER_GROUP = 4
FETCH_LIMIT = 250


def _top(query, items, title, snippet, path, kind):
    items = list(items)
    if not items:
        return []
    scores = search_scores(query, [f"{title(i)} {snippet(i)}" for i in items])
    ranked = sorted(((s, i) for s, i in zip(scores, items) if s >= MIN_SCORE), key=lambda p: p[0], reverse=True)[:PER_GROUP]
    return [{"type": kind, "id": i.id, "title": title(i), "snippet": (snippet(i) or "")[:140], "path": path(i), "score": round(s, 3)} for s, i in ranked]


def search(user, query: str) -> dict:
    college = user.profile.college
    now = timezone.now()
    routed = recommender.suggest(query, college)

    groups = {
        "faqs": _top(query, FAQ.objects.filter(college=college, is_active=True)[:FETCH_LIMIT],
                     lambda f: f.question, lambda f: f.answer, lambda f: "/accessbridge?tab=faqs", "faq"),
        "directory": _top(query, DirectoryEntry.objects.filter(college=college, is_active=True)[:FETCH_LIMIT],
                          lambda d: d.name, lambda d: d.description, lambda d: d.route_path or "/accessbridge?tab=directory", "directory"),
        "announcements": _top(query, ann_services.visible_to(user)[:FETCH_LIMIT],
                              lambda a: a.title, lambda a: a.body, lambda a: f"/announcements?type={a.type}", "announcement"),
        "events": _top(query, Event.objects.filter(college=college, status="scheduled", ends_at__gte=now)[:FETCH_LIMIT],
                       lambda e: e.title, lambda e: f"{e.venue}. {e.description}", lambda e: f"/events/{e.id}", "event"),
        "donations": _top(query, Donation.objects.filter(college=college, status="available")[:FETCH_LIMIT],
                          lambda d: d.title, lambda d: d.description, lambda d: f"/donations/{d.id}", "donation"),
        "food": _top(query, FoodShare.objects.filter(college=college, status="available", consume_before__gt=now)[:FETCH_LIMIT],
                     lambda f: f.title, lambda f: f.description, lambda f: f"/mealshare/{f.id}", "food"),
        "lost": _top(query, LostItem.objects.filter(college=college, status__in=["open", "matched"])[:FETCH_LIMIT],
                     lambda i: i.item_name, lambda i: f"{i.description} {i.location}", lambda i: f"/lost-found/lost/{i.id}", "lost_item"),
        "found": _top(query, FoundItem.objects.filter(college=college, status__in=["open", "matched"])[:FETCH_LIMIT],
                      lambda i: i.item_name, lambda i: f"{i.description} {i.location}", lambda i: f"/lost-found/found/{i.id}", "found_item"),
        "queues": _top(query, QueueService.objects.filter(college=college, is_active=True),
                       lambda s: s.name, lambda s: s.description, lambda s: "/queue", "queue"),
    }
    return {
        "query": query,
        "services": routed["suggestions"] if routed["suggestions"][0]["id"] != "general" else [],
        "results": groups,
        "total": sum(len(v) for v in groups.values()),
        "safety_notice": routed["safety_notice"],
        "method": "tf-idf similarity + keyword routing (runs on this server; queries are not stored)",
    }
