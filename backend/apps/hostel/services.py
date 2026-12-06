from datetime import timedelta

from django.core.exceptions import PermissionDenied, ValidationError
from django.utils import timezone

from .models import LeaveRequest, RoomRequest
from apps.notifications.services import notify, notify_many, users_with_role

STAFF_ROLES = {"hostel_staff", "admin"}
MAX_LEAVE_DAYS = 30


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


def require_resident(user):
    if not is_resident(user):
        raise PermissionDenied("Only hostel residents can do this.")


def require_staff(user):
    if not is_staff(user):
        raise PermissionDenied("Only hostel staff or an administrator can do this.")


# ---------------------------------------------------------------------- leave
def create_leave(user, data: dict) -> LeaveRequest:
    require_resident(user)
    now = timezone.now()
    start, end = data["from_at"], data["to_at"]
    if end <= start:
        raise ValidationError("The return time must be after the departure time.")
    if end <= now:
        raise ValidationError("That period is already over.")
    if end - start > timedelta(days=MAX_LEAVE_DAYS):
        raise ValidationError(f"Leave can't be longer than {MAX_LEAVE_DAYS} days — please speak to the warden.")
    overlap = LeaveRequest.objects.filter(
        user=user, status__in=LeaveRequest.ACTIVE, from_at__lt=end, to_at__gt=start
    ).exists()
    if overlap:
        raise ValidationError("You already have a pending or approved request overlapping these dates.")
    p = user.profile
    leave = LeaveRequest.objects.create(user=user, college=p.college, hostel=p.hostel, **data)
    notify_many([u.id for u in users_with_role(p.college, "hostel_staff")], "request_decision", f"New leave request from {p.full_name}",
                f"{leave.get_leave_type_display()} to {leave.destination}", "/hostel?tab=leave", "normal", dedupe_prefix=f"leave-new:{leave.id}")
    return leave


def decide_leave(leave: LeaveRequest, actor, approve: bool, note: str = "") -> LeaveRequest:
    require_staff(actor)
    if actor.profile.college_id != leave.college_id and not actor.is_superuser:
        raise PermissionDenied("This request belongs to a different college.")
    if leave.status != LeaveRequest.STATUS_PENDING:
        raise ValidationError(f"This request is already {leave.status}.")
    if not approve and not note.strip():
        raise ValidationError("Please give a short reason when rejecting a request.")
    leave.status = LeaveRequest.STATUS_APPROVED if approve else LeaveRequest.STATUS_REJECTED
    leave.decision_note, leave.decided_by, leave.decided_at = note.strip(), actor, timezone.now()
    leave.save(update_fields=["status", "decision_note", "decided_by", "decided_at"])
    notify(leave.user, "request_decision", f"Your leave request was {leave.status}", leave.decision_note or f"{leave.get_leave_type_display()} to {leave.destination}",
           "/hostel?tab=leave", "high", f"leave-decision:{leave.id}")
    return leave


def cancel_leave(leave: LeaveRequest, user) -> LeaveRequest:
    if leave.user_id != user.id:
        raise PermissionDenied("You can only cancel your own request.")
    if leave.status not in LeaveRequest.ACTIVE:
        raise ValidationError("Only a pending or approved request can be cancelled.")
    if leave.from_at <= timezone.now() and leave.status == LeaveRequest.STATUS_APPROVED:
        raise ValidationError("This leave has already started.")
    leave.status = LeaveRequest.STATUS_CANCELLED
    leave.save(update_fields=["status"])
    return leave


# ---------------------------------------------------------------- room requests
def create_room_request(user, data: dict) -> RoomRequest:
    require_resident(user)
    p = user.profile
    req = RoomRequest.objects.create(user=user, college=p.college, hostel=p.hostel, **data)
    notify_many([u.id for u in users_with_role(p.college, "hostel_staff")], "request_decision", f"New room request from {p.full_name}",
                req.get_request_type_display(), "/hostel?tab=requests", "normal", dedupe_prefix=f"room-new:{req.id}")
    return req


def decide_room_request(req: RoomRequest, actor, status: str, response: str = "") -> RoomRequest:
    require_staff(actor)
    if actor.profile.college_id != req.college_id and not actor.is_superuser:
        raise PermissionDenied("This request belongs to a different college.")
    allowed = {
        RoomRequest.STATUS_PENDING: {"approved", "rejected"},
        RoomRequest.STATUS_APPROVED: {"completed"},
    }
    if status not in allowed.get(req.status, set()):
        raise ValidationError(f"A {req.status} request can't be marked {status}.")
    if status == "rejected" and not response.strip():
        raise ValidationError("Please give a short reason when rejecting a request.")
    req.status, req.response, req.handled_by, req.handled_at = status, response.strip(), actor, timezone.now()
    req.save(update_fields=["status", "response", "handled_by", "handled_at"])
    notify(req.user, "request_decision", f"Your room request was {req.status}", req.response or req.get_request_type_display(),
           "/hostel?tab=requests", "high", f"room-decision:{req.id}:{req.status}")
    return req
