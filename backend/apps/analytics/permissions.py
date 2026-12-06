from rest_framework.permissions import BasePermission

from apps.accounts.permissions import IsAccountActive, IsAdmin


class IsCollegeAdmin(BasePermission):
    """Administrator who belongs to a college (every query here is scoped to that college)."""
    message = "This action requires Administrator privileges."

    def has_permission(self, request, view):
        if not (IsAccountActive().has_permission(request, view) and IsAdmin().has_permission(request, view)):
            return False
        return getattr(request.user, "profile", None) is not None
