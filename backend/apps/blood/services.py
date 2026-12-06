from django.core.exceptions import PermissionDenied, ValidationError
from django.utils import timezone

from .models import BloodDonor, BloodRequest, BloodResponse
from apps.notifications.services import notify, notify_many


def notify_donors(req: BloodRequest):
    """Urgent/emergency requests alert compatible, available donors in the college. Donors learn only that a
    request exists — never who asked or why; contact details stay opt-in via respond()."""
    if req.urgency not in ("urgent", "emergency"):
        return 0
    donors = find_compatible_donors(req.college, req.blood_group_needed).exclude(user_id=req.requester_id)
    emergency = req.urgency == "emergency"
    return notify_many([d.user_id for d in donors], "blood_emergency",
                       f"{'EMERGENCY' if emergency else 'Urgent'}: {req.blood_group_needed} blood needed ({req.units_needed} unit{'s' if req.units_needed != 1 else ''})",
                       f"{req.hospital or 'On campus'}. You're compatible — open the request if you can help.",
                       f"/blood/{req.id}", "urgent" if emergency else "high", dedupe_prefix=f"breq:{req.id}")

# recipient_group -> donor groups that can safely donate to them.
COMPATIBLE_DONORS = {
    "O+": ["O+", "O-"],
    "O-": ["O-"],
    "A+": ["A+", "A-", "O+", "O-"],
    "A-": ["A-", "O-"],
    "B+": ["B+", "B-", "O+", "O-"],
    "B-": ["B-", "O-"],
    "AB+": ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],  # universal recipient
    "AB-": ["A-", "B-", "AB-", "O-"],
}


def compatible_donor_groups(recipient_group: str) -> list:
    return COMPATIBLE_DONORS.get(recipient_group, [])


def find_compatible_donors(college, blood_group_needed: str):
    return BloodDonor.objects.filter(
        college=college, blood_group__in=compatible_donor_groups(blood_group_needed), is_available=True
    ).select_related("user__profile")


def respond_to_request(request_obj: BloodRequest, donor: BloodDonor) -> BloodResponse:
    if request_obj.status != BloodRequest.STATUS_OPEN:
        raise ValidationError("This request is no longer open.")
    if donor.blood_group not in compatible_donor_groups(request_obj.blood_group_needed):
        raise ValidationError(f"{donor.blood_group} is not compatible with a request for {request_obj.blood_group_needed}.")
    if not donor.is_available:
        raise ValidationError("You're currently marked as unavailable to donate.")
    response, created = BloodResponse.objects.get_or_create(request=request_obj, donor=donor)
    if not created:
        raise ValidationError("You've already responded to this request.")
    notify(request_obj.requester, "blood_response", f"A donor can help with your {request_obj.blood_group_needed} request",
           "Open the request to see their contact details.", f"/blood/{request_obj.id}", "high", f"bresp:{response.id}")
    return response


def confirm_response(response_obj: BloodResponse, actor) -> BloodResponse:
    if actor.id != response_obj.request.requester_id and not actor.is_superuser:
        raise PermissionDenied("Only the requester can confirm a donor response.")
    response_obj.status = BloodResponse.STATUS_CONFIRMED
    response_obj.save(update_fields=["status"])
    notify(response_obj.donor.user, "blood_response", "Your offer to donate was confirmed",
           f"Thank you — the requester confirmed your help with the {response_obj.request.blood_group_needed} request.",
           f"/blood/{response_obj.request_id}", "high", f"bconf:{response_obj.id}")
    return response_obj


def close_request(request_obj: BloodRequest, actor, fulfilled: bool) -> BloodRequest:
    if actor.id != request_obj.requester_id and not actor.is_superuser:
        profile = getattr(actor, "profile", None)
        if not profile or profile.role.name != "admin":
            raise PermissionDenied("Only the requester (or an administrator) can close this request.")
    request_obj.status = BloodRequest.STATUS_FULFILLED if fulfilled else BloodRequest.STATUS_CLOSED
    request_obj.save(update_fields=["status"])
    return request_obj


def mark_donated(donor: BloodDonor) -> BloodDonor:
    donor.last_donated_at = timezone.now().date()
    donor.save(update_fields=["last_donated_at"])
    return donor
