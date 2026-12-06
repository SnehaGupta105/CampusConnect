from django.conf import settings
from django.db import models

from apps.campuses.models import College


class Complaint(models.Model):
    CATEGORY_CHOICES = [
        ("electricity", "Electricity"),
        ("water", "Water"),
        ("wifi", "Wi-Fi"),
        ("classroom", "Classroom"),
        ("washroom", "Washroom"),
        ("furniture", "Furniture"),
        ("hostel_maintenance", "Hostel Maintenance"),
        ("cleanliness", "Cleanliness"),
        ("security", "Security"),
        ("other", "Other"),
    ]

    PRIORITY_CHOICES = [
        ("low", "Low"),
        ("medium", "Medium"),
        ("high", "High"),
        ("urgent", "Urgent"),
    ]

    STATUS_REPORTED = "reported"
    STATUS_ASSIGNED = "assigned"
    STATUS_IN_PROGRESS = "in_progress"
    STATUS_RESOLVED = "resolved"
    STATUS_USER_VERIFIED = "user_verified"
    STATUS_CLOSED = "closed"

    STATUS_CHOICES = [
        (STATUS_REPORTED, "Reported"),
        (STATUS_ASSIGNED, "Assigned"),
        (STATUS_IN_PROGRESS, "In Progress"),
        (STATUS_RESOLVED, "Resolved"),
        (STATUS_USER_VERIFIED, "User Verified"),
        (STATUS_CLOSED, "Closed"),
    ]

    # Linear happy-path order used to validate/derive allowed transitions.
    STATUS_ORDER = [STATUS_REPORTED, STATUS_ASSIGNED, STATUS_IN_PROGRESS,
                     STATUS_RESOLVED, STATUS_USER_VERIFIED, STATUS_CLOSED]

    reporter = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="complaints")
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name="complaints")

    title = models.CharField(max_length=200)
    description = models.TextField()
    category = models.CharField(max_length=30, choices=CATEGORY_CHOICES)
    location = models.CharField(max_length=255, blank=True)
    building = models.CharField(max_length=150, blank=True)
    room = models.CharField(max_length=50, blank=True)
    image = models.ImageField(upload_to="complaints/images/", null=True, blank=True)

    priority = models.CharField(max_length=10, choices=PRIORITY_CHOICES, default="medium")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_REPORTED)

    # What the smart-categoriser suggested when this was filed (kept so we can measure its accuracy).
    ai_category = models.CharField(max_length=30, blank=True)
    ai_priority = models.CharField(max_length=10, blank=True)
    ai_confidence = models.FloatField(null=True, blank=True)
    used_ai_suggestion = models.BooleanField(default=False, help_text="The reporter applied the AI suggestion in the form.")

    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="assigned_complaints"
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    resolved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["college", "status"]),
            models.Index(fields=["category"]),
            models.Index(fields=["reporter"]),
        ]

    def __str__(self):
        return f"{self.title} ({self.get_status_display()})"


class ComplaintUpdate(models.Model):
    """Audit trail of every status change / assignment / note on a complaint,
    also what renders as the tracker timeline on the frontend."""
    complaint = models.ForeignKey(Complaint, on_delete=models.CASCADE, related_name="updates")
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="complaint_updates")
    old_status = models.CharField(max_length=20, blank=True)
    new_status = models.CharField(max_length=20, blank=True)
    note = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]

    def __str__(self):
        return f"{self.complaint_id}: {self.old_status} -> {self.new_status}"
