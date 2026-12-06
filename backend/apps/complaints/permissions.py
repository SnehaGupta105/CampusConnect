from rest_framework.permissions import BasePermission, SAFE_METHODS
from apps.accounts.models import Role

STAFF_ROLES = {Role.MAINTENANCE_STAFF, Role.HOSTEL_STAFF, Role.ADMIN}


def _role(user):
    profile = getattr(user, "profile", None)
    return profile.role.name if profile else None


class IsComplaintStaff(BasePermission):
    """Maintenance staff, hostel staff and admins can triage any complaint
    in their own college (assign / progress / resolve / close)."""
    message = "Only Maintenance Staff, Hostel Staff or an Administrator can perform this action."

    def has_permission(self, request, view):
        user = request.user
        if not user.is_authenticated:
            return False
        if user.is_superuser:
            return True
        return _role(user) in STAFF_ROLES


class IsReporterOrStaff(BasePermission):
    """Read/verify access: the reporter themself, or complaint staff."""

    def has_object_permission(self, request, view, obj):
        user = request.user
        if user.is_superuser or _role(user) in STAFF_ROLES:
            return True
        if request.method in SAFE_METHODS:
            return obj.reporter_id == user.id
        return obj.reporter_id == user.id
