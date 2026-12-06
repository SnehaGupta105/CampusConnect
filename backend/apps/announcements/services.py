from django.core.exceptions import PermissionDenied, ValidationError
from django.db.models import Exists, OuterRef, Q
from django.utils import timezone

from apps.accounts.models import Profile
from .models import (
    Announcement, AnnouncementRead, FACULTY_DEPARTMENT_ONLY, POSTER_ROLES,
    RESIDENT_ONLY_TYPES, SCOPE_ANY, SCOPE_NON_RESIDENTS, SCOPE_RESIDENTS, TYPE_CHOICES,
)

DeptThrough = Announcement.target_departments.through
RoleThrough = Announcement.target_roles.through
HostelThrough = Announcement.target_hostels.through


def _role(user):
    p = getattr(user, "profile", None)
    return p.role.name if p else None


def is_admin(user):
    return user.is_superuser or _role(user) == "admin"


def postable_types(user):
    if user.is_superuser:
        return [t for t, _ in TYPE_CHOICES]
    role = _role(user)
    return [t for t, _ in TYPE_CHOICES if role in POSTER_ROLES[t]]


def can_post(user, ann_type: str) -> bool:
    return ann_type in postable_types(user)


def can_manage(user, ann: Announcement) -> bool:
    return is_admin(user) or ann.author_id == user.id


def visible_to(user):
    """Announcements this person should see: same college, live, and matching
    every targeting dimension. Authors always see their own; admins see all."""
    p = user.profile
    now = timezone.now()
    qs = Announcement.objects.filter(college=p.college, is_active=True).filter(
        Q(expires_at__isnull=True) | Q(expires_at__gt=now)
    )
    if is_admin(user):
        return qs
    has_dept = Exists(DeptThrough.objects.filter(announcement_id=OuterRef("pk")))
    my_dept = Exists(DeptThrough.objects.filter(announcement_id=OuterRef("pk"), department_id=p.department_id))
    has_role = Exists(RoleThrough.objects.filter(announcement_id=OuterRef("pk")))
    my_role = Exists(RoleThrough.objects.filter(announcement_id=OuterRef("pk"), role_id=p.role_id))
    has_hostel = Exists(HostelThrough.objects.filter(announcement_id=OuterRef("pk")))
    my_hostel = Exists(HostelThrough.objects.filter(announcement_id=OuterRef("pk"), hostel_id=p.hostel_id))

    scope_ok = Q(hostel_scope=SCOPE_ANY)
    scope_ok |= Q(hostel_scope=SCOPE_RESIDENTS) if p.is_hostel_resident else Q(hostel_scope=SCOPE_NON_RESIDENTS)

    targeted = (~has_dept | my_dept) & (~has_role | my_role) & (~has_hostel | my_hostel)
    return qs.filter(Q(author=user) | (scope_ok & targeted))


def audience_profiles(college, departments, roles, scope, hostels):
    """How many active people in `college` a draft announcement would reach —
    the same rules as visible_to(), expressed over profiles. Admins are
    excluded from the count (they see everything regardless)."""
    qs = Profile.objects.filter(college=college, verification_status__in=["approved", "not_required"]).exclude(role__name="admin")
    if departments:
        qs = qs.filter(department__in=departments)
    if roles:
        qs = qs.filter(role__in=roles)
    if hostels:
        qs = qs.filter(hostel__in=hostels)
    if scope == SCOPE_RESIDENTS:
        qs = qs.filter(is_hostel_resident=True)
    elif scope == SCOPE_NON_RESIDENTS:
        qs = qs.filter(is_hostel_resident=False)
    return qs


def validate_and_normalise(user, data: dict) -> dict:
    """Apply role-based posting rules and return the (possibly adjusted)
    targeting: faculty are confined to their own department, hostel/mess
    notices are always for residents."""
    ann_type = data["type"]
    if not can_post(user, ann_type):
        raise PermissionDenied(f"Your role cannot post '{ann_type}' announcements.")
    profile = user.profile
    college = profile.college
    departments = list(data.get("target_departments", []))
    hostels = list(data.get("target_hostels", []))
    scope = data.get("hostel_scope", SCOPE_ANY)

    if any(d.college_id != college.id for d in departments):
        raise ValidationError("Departments must belong to your college.")
    if any(h.college_id != college.id for h in hostels):
        raise ValidationError("Hostels must belong to your college.")

    if _role(user) == "faculty" and ann_type in FACULTY_DEPARTMENT_ONLY:
        if not profile.department_id:
            raise ValidationError("Your profile has no department, so you can't post department announcements.")
        departments = [profile.department]
    if ann_type in RESIDENT_ONLY_TYPES:
        scope = SCOPE_RESIDENTS
    if hostels and scope == SCOPE_NON_RESIDENTS:
        raise ValidationError("Targeting specific hostels contradicts 'non-residents only'.")
    return {"departments": departments, "hostels": hostels, "scope": scope}


def mark_read(announcement, user):
    AnnouncementRead.objects.get_or_create(announcement=announcement, user=user)


def audience_count(college, departments, roles, scope, hostels) -> int:
    return audience_profiles(college, departments, roles, scope, hostels).count()
