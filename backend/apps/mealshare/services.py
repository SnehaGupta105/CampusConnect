from django.core.exceptions import PermissionDenied, ValidationError
from django.utils import timezone

from apps.notifications.services import notify
from .models import FoodShare, FoodRequest


def create_request(food_share: FoodShare, requester, message: str = "") -> FoodRequest:
    if food_share.consume_before <= timezone.now():
        raise ValidationError("This food listing has expired.")
    if food_share.status != FoodShare.STATUS_AVAILABLE:
        raise ValidationError("This food is no longer available.")
    if food_share.sharer_id == requester.id:
        raise ValidationError("You can't request your own food listing.")
    if FoodRequest.objects.filter(food_share=food_share, requester=requester, status=FoodRequest.STATUS_PENDING).exists():
        raise ValidationError("You already have a pending request for this listing.")
    req = FoodRequest.objects.create(food_share=food_share, requester=requester, message=message)
    notify(food_share.sharer, "food_update", f"New request for “{food_share.title}”", message or "Someone would like this food.",
           f"/mealshare/{food_share.id}", "normal", f"req-new:mealshare:{req.id}")
    return req


def _require_sharer(request_obj: FoodRequest, actor):
    if actor.id != request_obj.food_share.sharer_id and not actor.is_superuser:
        raise PermissionDenied("Only the person who shared this food can manage requests on it.")


def approve_request(request_obj: FoodRequest, actor) -> FoodRequest:
    _require_sharer(request_obj, actor)
    if request_obj.status != FoodRequest.STATUS_PENDING:
        raise ValidationError(f"This request is already '{request_obj.status}'.")
    request_obj.status = FoodRequest.STATUS_APPROVED
    request_obj.save(update_fields=["status", "updated_at"])

    food_share = request_obj.food_share
    food_share.status = FoodShare.STATUS_RESERVED
    food_share.save(update_fields=["status"])

    FoodRequest.objects.filter(food_share=food_share, status=FoodRequest.STATUS_PENDING).exclude(
        id=request_obj.id
    ).update(status=FoodRequest.STATUS_REJECTED)
    notify(request_obj.requester, "food_update", f"Your request for “{request_obj.food_share.title}” was approved", "Arrange the pickup with the owner.",
           f"/mealshare/{request_obj.food_share_id}", "high", f"req-approved:mealshare:{request_obj.id}")
    return request_obj


def reject_request(request_obj: FoodRequest, actor) -> FoodRequest:
    _require_sharer(request_obj, actor)
    if request_obj.status != FoodRequest.STATUS_PENDING:
        raise ValidationError(f"This request is already '{request_obj.status}'.")
    request_obj.status = FoodRequest.STATUS_REJECTED
    request_obj.save(update_fields=["status", "updated_at"])
    notify(request_obj.requester, "food_update", f"Your request for “{request_obj.food_share.title}” was declined", "",
           f"/mealshare/{request_obj.food_share_id}", "high", f"req-declined:mealshare:{request_obj.id}")
    return request_obj


def complete_request(request_obj: FoodRequest, actor) -> FoodRequest:
    _require_sharer(request_obj, actor)
    if request_obj.status != FoodRequest.STATUS_APPROVED:
        raise ValidationError("Only an approved request can be marked as collected.")
    request_obj.status = FoodRequest.STATUS_COMPLETED
    request_obj.save(update_fields=["status", "updated_at"])

    food_share = request_obj.food_share
    food_share.status = FoodShare.STATUS_COLLECTED
    food_share.collected_at = timezone.now()
    food_share.save(update_fields=["status", "collected_at"])
    notify(request_obj.requester, "food_update", f"Your request for “{request_obj.food_share.title}” was marked as collected", "",
           f"/mealshare/{request_obj.food_share_id}", "high", f"req-marked as collected:mealshare:{request_obj.id}")
    return request_obj


def expire_stale_listings(college=None):
    """Flip available listings past consume_before to expired. Done lazily on
    read in Phase 4 (no Celery yet — see Phase 9)."""
    qs = FoodShare.objects.filter(status=FoodShare.STATUS_AVAILABLE, consume_before__lte=timezone.now())
    if college:
        qs = qs.filter(college=college)
    qs.update(status=FoodShare.STATUS_EXPIRED)


def impact_stats(college):
    expire_stale_listings(college)
    completed = FoodRequest.objects.filter(food_share__college=college, status=FoodRequest.STATUS_COMPLETED)
    servings = sum(r.food_share.quantity_servings for r in completed.select_related("food_share"))
    return {
        "meals_shared": completed.count(),
        "estimated_servings_saved": servings,
        "active_listings": FoodShare.objects.filter(college=college, status=FoodShare.STATUS_AVAILABLE).count(),
    }
