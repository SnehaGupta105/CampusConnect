from django.core.exceptions import PermissionDenied, ValidationError
from django.utils import timezone

from apps.notifications.services import notify
from .models import Donation, DonationRequest


def create_request(donation: Donation, requester, message: str = "") -> DonationRequest:
    if donation.status != Donation.STATUS_AVAILABLE:
        raise ValidationError("This item is no longer available.")
    if donation.donor_id == requester.id:
        raise ValidationError("You can't request your own donation.")
    if DonationRequest.objects.filter(donation=donation, requester=requester, status=DonationRequest.STATUS_PENDING).exists():
        raise ValidationError("You already have a pending request for this item.")
    req = DonationRequest.objects.create(donation=donation, requester=requester, message=message)
    notify(donation.donor, "donation_update", f"New request for “{donation.title}”", message or "Someone would like this item.",
           f"/donations/{donation.id}", "normal", f"req-new:donations:{req.id}")
    return req


def _require_donor(request_obj: DonationRequest, actor):
    if actor.id != request_obj.donation.donor_id and not actor.is_superuser:
        raise PermissionDenied("Only the donor can manage requests on this item.")


def approve_request(request_obj: DonationRequest, actor) -> DonationRequest:
    _require_donor(request_obj, actor)
    if request_obj.status != DonationRequest.STATUS_PENDING:
        raise ValidationError(f"This request is already '{request_obj.status}'.")
    request_obj.status = DonationRequest.STATUS_APPROVED
    request_obj.save(update_fields=["status", "updated_at"])

    donation = request_obj.donation
    donation.status = Donation.STATUS_RESERVED
    donation.save(update_fields=["status"])

    # Other pending requests on the same item are now moot.
    DonationRequest.objects.filter(donation=donation, status=DonationRequest.STATUS_PENDING).exclude(
        id=request_obj.id
    ).update(status=DonationRequest.STATUS_REJECTED)
    notify(request_obj.requester, "donation_update", f"Your request for “{request_obj.donation.title}” was approved", "Arrange the pickup with the owner.",
           f"/donations/{request_obj.donation_id}", "high", f"req-approved:donations:{request_obj.id}")
    return request_obj


def reject_request(request_obj: DonationRequest, actor) -> DonationRequest:
    _require_donor(request_obj, actor)
    if request_obj.status != DonationRequest.STATUS_PENDING:
        raise ValidationError(f"This request is already '{request_obj.status}'.")
    request_obj.status = DonationRequest.STATUS_REJECTED
    request_obj.save(update_fields=["status", "updated_at"])
    notify(request_obj.requester, "donation_update", f"Your request for “{request_obj.donation.title}” was declined", "",
           f"/donations/{request_obj.donation_id}", "high", f"req-declined:donations:{request_obj.id}")
    return request_obj


def complete_request(request_obj: DonationRequest, actor) -> DonationRequest:
    _require_donor(request_obj, actor)
    if request_obj.status != DonationRequest.STATUS_APPROVED:
        raise ValidationError("Only an approved request can be marked as collected.")
    request_obj.status = DonationRequest.STATUS_COMPLETED
    request_obj.save(update_fields=["status", "updated_at"])

    donation = request_obj.donation
    donation.status = Donation.STATUS_COLLECTED
    donation.collected_at = timezone.now()
    donation.save(update_fields=["status", "collected_at"])
    notify(request_obj.requester, "donation_update", f"Your request for “{request_obj.donation.title}” was marked as collected", "",
           f"/donations/{request_obj.donation_id}", "high", f"req-marked as collected:donations:{request_obj.id}")
    return request_obj


def impact_stats(college):
    now = timezone.now()
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    return {
        "items_reused_this_month": Donation.objects.filter(
            college=college, status=Donation.STATUS_COLLECTED, collected_at__gte=month_start
        ).count(),
        "items_currently_available": Donation.objects.filter(college=college, status=Donation.STATUS_AVAILABLE).count(),
        "total_donors": Donation.objects.filter(college=college).values("donor_id").distinct().count(),
    }
