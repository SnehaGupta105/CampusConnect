from django.conf import settings
from django.db import models

from apps.accounts.models import Role
from apps.campuses.models import College, Department, Hostel

TYPE_CHOICES = [
    ("general", "General"), ("academic", "Academic"), ("placement", "Placement"),
    ("emergency", "Emergency"), ("hostel", "Hostel"), ("mess", "Mess"),
    ("events", "Events"), ("department", "Department"),
]

# Who may post each type. Administrators can post everything.
POSTER_ROLES = {
    "general": {"admin"},
    "academic": {"faculty", "admin"},
    "placement": {"tp_cell", "admin"},
    "emergency": {"admin"},
    "hostel": {"hostel_staff", "admin"},
    "mess": {"mess_staff", "admin"},
    "events": {"faculty", "tp_cell", "admin"},
    "department": {"faculty", "admin"},
}

# Types a faculty member may only aim at their own department.
FACULTY_DEPARTMENT_ONLY = {"academic", "department"}
# Types that only make sense for hostel residents.
RESIDENT_ONLY_TYPES = {"hostel", "mess"}

SCOPE_ANY, SCOPE_RESIDENTS, SCOPE_NON_RESIDENTS = "any", "residents", "non_residents"
HOSTEL_SCOPE_CHOICES = [(SCOPE_ANY, "Everyone"), (SCOPE_RESIDENTS, "Hostel residents only"), (SCOPE_NON_RESIDENTS, "Non-residents only")]


class Announcement(models.Model):
    """Targeted by college (always), then optionally narrowed by department,
    role, hostel-residency and specific hostels. An empty target list means
    'no restriction on that dimension'."""
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name="announcements")
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="announcements")

    title = models.CharField(max_length=200)
    body = models.TextField()
    type = models.CharField(max_length=15, choices=TYPE_CHOICES, default="general")

    hostel_scope = models.CharField(max_length=15, choices=HOSTEL_SCOPE_CHOICES, default=SCOPE_ANY)
    target_departments = models.ManyToManyField(Department, blank=True, related_name="announcements")
    target_roles = models.ManyToManyField(Role, blank=True, related_name="announcements")
    target_hostels = models.ManyToManyField(Hostel, blank=True, related_name="announcements")

    is_pinned = models.BooleanField(default=False)
    expires_at = models.DateTimeField(null=True, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-is_pinned", "-created_at"]
        indexes = [models.Index(fields=["college", "is_active", "type"])]

    def __str__(self):
        return f"[{self.type}] {self.title}"


class AnnouncementRead(models.Model):
    announcement = models.ForeignKey(Announcement, on_delete=models.CASCADE, related_name="reads")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="announcement_reads")
    read_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["announcement", "user"], name="unique_announcement_read")]
