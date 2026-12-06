from django.conf import settings
from django.db import models

from apps.campuses.models import College

CATEGORY_CHOICES = [
    ("fees", "Fees & Scholarships"),
    ("placement", "Placement & Careers"),
    ("hostel", "Hostel"),
    ("mess", "Mess & Food"),
    ("academic", "Academic"),
    ("wellbeing", "Wellbeing & Safety"),
    ("other", "Other"),
]

# Which role is the first point of contact for each support category.
# Administrators can always see and answer everything in their college.
CATEGORY_HANDLER_ROLES = {
    "fees": "account_office",
    "placement": "tp_cell",
    "hostel": "hostel_staff",
    "mess": "mess_staff",
    "academic": "faculty",
    "wellbeing": "admin",
    "other": "admin",
}


class DirectoryEntry(models.Model):
    """An office/contact students can look up. Colleges maintain their own
    entries (Django admin) — contact details are optional so we never show
    made-up numbers."""
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name="directory_entries")
    name = models.CharField(max_length=150)
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES, default="other")
    description = models.CharField(max_length=300, blank=True)
    location = models.CharField(max_length=150, blank=True)
    hours = models.CharField(max_length=100, blank=True)
    phone = models.CharField(max_length=30, blank=True)
    email = models.EmailField(blank=True)
    route_path = models.CharField(max_length=100, blank=True, help_text="Optional in-app link, e.g. /queue")
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["category", "name"]
        verbose_name_plural = "directory entries"

    def __str__(self):
        return f"{self.name} ({self.college.code})"


class FAQ(models.Model):
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name="faqs")
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES, default="other")
    question = models.CharField(max_length=255)
    answer = models.TextField()
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["category", "id"]
        verbose_name = "FAQ"

    def __str__(self):
        return self.question


class SupportRequest(models.Model):
    STATUS_OPEN = "open"
    STATUS_IN_PROGRESS = "in_progress"
    STATUS_RESOLVED = "resolved"
    STATUS_CHOICES = [(STATUS_OPEN, "Open"), (STATUS_IN_PROGRESS, "In Progress"), (STATUS_RESOLVED, "Resolved")]

    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name="support_requests")
    # Always stored so the student can see replies to their own request.
    # When is_anonymous is set, responders never see who this is (see serializers).
    submitted_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="support_requests")
    is_anonymous = models.BooleanField(default=False)

    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES)
    subject = models.CharField(max_length=150)
    message = models.TextField()
    status = models.CharField(max_length=12, choices=STATUS_CHOICES, default=STATUS_OPEN)

    response = models.TextField(blank=True)
    responded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="support_responses"
    )
    responded_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["college", "category", "status"])]

    def __str__(self):
        return f"{self.subject} ({self.get_status_display()})"
