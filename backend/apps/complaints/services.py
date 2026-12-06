from django.core.exceptions import PermissionDenied, ValidationError
from django.utils import timezone

from apps.accounts.models import Role
from .models import Complaint, ComplaintUpdate
from apps.notifications.services import notify


def _notify_status(complaint, actor, new_status, note):
    """Tell the OTHER party: staff actions notify the reporter; the reporter's verify/reopen notify the assignee."""
    label = dict(Complaint.STATUS_CHOICES).get(new_status, new_status)
    link = f"/campus-fix/{complaint.id}"
    if actor.id != complaint.reporter_id:
        resolved = new_status == Complaint.STATUS_RESOLVED
        notify(complaint.reporter, "complaint_update", f"Your complaint “{complaint.title}” is now {label}",
               ("Please confirm whether it's actually fixed. " if resolved else "") + (note or ""), link,
               "high" if resolved else "normal", f"cstat:{complaint.id}:{new_status}:{complaint.updates.count()}")
    elif complaint.assigned_to_id and complaint.assigned_to_id != actor.id:
        reopened = new_status == Complaint.STATUS_IN_PROGRESS
        notify(complaint.assigned_to, "complaint_update",
               f"Reporter says “{complaint.title}” is {'NOT fixed' if reopened else 'fixed — thanks'}", note or "", link,
               "high" if reopened else "normal", f"cstat:{complaint.id}:{new_status}:{complaint.updates.count()}")

STAFF_ROLES = {Role.MAINTENANCE_STAFF, Role.HOSTEL_STAFF, Role.ADMIN}

# Each entry: from_status -> {to_status: "staff" | "reporter" | "either"}
TRANSITIONS = {
    Complaint.STATUS_REPORTED: {Complaint.STATUS_ASSIGNED: "staff", Complaint.STATUS_CLOSED: "staff"},
    Complaint.STATUS_ASSIGNED: {Complaint.STATUS_IN_PROGRESS: "staff", Complaint.STATUS_CLOSED: "staff"},
    Complaint.STATUS_IN_PROGRESS: {Complaint.STATUS_RESOLVED: "staff", Complaint.STATUS_CLOSED: "staff"},
    Complaint.STATUS_RESOLVED: {
        Complaint.STATUS_USER_VERIFIED: "reporter",
        Complaint.STATUS_IN_PROGRESS: "reporter",  # reopen: not actually fixed
        Complaint.STATUS_CLOSED: "staff",
    },
    Complaint.STATUS_USER_VERIFIED: {Complaint.STATUS_CLOSED: "staff"},
    Complaint.STATUS_CLOSED: {},
}


def _actor_role(user):
    if user.is_superuser:
        return "staff"
    profile = getattr(user, "profile", None)
    return "staff" if profile and profile.role.name in STAFF_ROLES else "reporter"


def transition(complaint: Complaint, new_status: str, actor, note: str = "") -> Complaint:
    allowed = TRANSITIONS.get(complaint.status, {})
    if new_status not in allowed:
        raise ValidationError(f"Cannot move a complaint from '{complaint.status}' to '{new_status}'.")

    required_party = allowed[new_status]
    actor_role = _actor_role(actor)

    if required_party == "staff" and actor_role != "staff":
        raise PermissionDenied("Only complaint staff can perform this action.")
    if required_party == "reporter" and not (actor.id == complaint.reporter_id or actor_role == "staff"):
        raise PermissionDenied("Only the reporter can perform this action.")

    old_status = complaint.status
    complaint.status = new_status
    if new_status == Complaint.STATUS_RESOLVED:
        complaint.resolved_at = timezone.now()
    complaint.save(update_fields=["status", "resolved_at", "updated_at"] if new_status == Complaint.STATUS_RESOLVED else ["status", "updated_at"])

    ComplaintUpdate.objects.create(
        complaint=complaint, actor=actor, old_status=old_status, new_status=new_status, note=note
    )
    _notify_status(complaint, actor, new_status, note)
    return complaint


def assign(complaint: Complaint, actor, assigned_to) -> Complaint:
    if _actor_role(actor) != "staff":
        raise PermissionDenied("Only complaint staff can assign complaints.")

    complaint.assigned_to = assigned_to
    if assigned_to.id != actor.id:
        notify(assigned_to, "complaint_update", f"New complaint assigned to you: {complaint.title}",
               f"{complaint.get_category_display()} · {complaint.priority} priority", f"/campus-fix/{complaint.id}",
               "high" if complaint.priority in ("high", "urgent") else "normal", f"cassign:{complaint.id}:{assigned_to.id}")
    assignee_name = getattr(getattr(assigned_to, "profile", None), "full_name", assigned_to.email)
    note = f"Assigned to {assignee_name}"

    if complaint.status == Complaint.STATUS_REPORTED:
        complaint.save(update_fields=["assigned_to"])
        return transition(complaint, Complaint.STATUS_ASSIGNED, actor, note=note)

    # Reassigning an already-assigned/in-progress complaint: no status change,
    # just record who it's now with.
    complaint.save(update_fields=["assigned_to", "updated_at"])
    ComplaintUpdate.objects.create(
        complaint=complaint, actor=actor, old_status=complaint.status, new_status=complaint.status, note=note
    )
    return complaint
