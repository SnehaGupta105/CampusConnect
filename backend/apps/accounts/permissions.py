from rest_framework.permissions import BasePermission
from .models import Role


class IsAccountActive(BasePermission):
    """
    Blocks any authenticated-but-not-yet-approved privileged account from
    using protected endpoints. Students and approved staff pass through.
    """
    message = "Your account is pending verification by the Campus Administrator."

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        profile = getattr(user, "profile", None)
        if profile is None:
            return False
        return profile.is_account_active


class IsAdmin(BasePermission):
    message = "This action requires Administrator privileges."

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        if user.is_superuser:
            return True
        profile = getattr(user, "profile", None)
        return bool(profile and profile.role.name == Role.ADMIN and profile.is_account_active)


def has_role(*role_names):
    """
    Permission-class factory: has_role(Role.TP_CELL, Role.ADMIN) returns a
    permission class allowing only those roles (plus always allowing
    superusers/ADMIN). Use per-view: permission_classes = [IsAuthenticated,
    has_role(Role.HOSTEL_STAFF)]
    """

    class _HasRole(BasePermission):
        message = f"This action requires one of these roles: {', '.join(role_names)}."

        def has_permission(self, request, view):
            user = request.user
            if not user or not user.is_authenticated:
                return False
            if user.is_superuser:
                return True
            profile = getattr(user, "profile", None)
            if not profile or not profile.is_account_active:
                return False
            return profile.role.name in role_names or profile.role.name == Role.ADMIN

    return _HasRole
