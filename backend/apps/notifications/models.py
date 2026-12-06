from django.conf import settings
from django.db import models
from django.db.models import Q

# type -> (label, category). Category decides which preference switch applies:
#   service  - things that happen to YOUR requests/items (can be muted)
#   campus   - broadcasts: announcements, events, hostel/mess news (can be muted)
#   safety   - emergencies: ALWAYS delivered in-app, cannot be muted
#   account  - account/verification/admin tasks: ALWAYS delivered in-app
TYPES = {
    "complaint_update": ("Complaint update", "service"),
    "lost_found_match": ("Lost & found match", "service"),
    "claim_update": ("Claim update", "service"),
    "donation_update": ("Donation request", "service"),
    "food_update": ("Food request", "service"),
    "blood_response": ("Blood donor response", "service"),
    "queue_turn": ("Queue turn", "service"),
    "request_decision": ("Request decision", "service"),
    "support_reply": ("Support reply", "service"),
    "support_new": ("New support request", "service"),
    "announcement": ("Announcement", "campus"),
    "hostel_notice": ("Hostel announcement", "campus"),
    "mess_update": ("Mess update", "campus"),
    "event_update": ("Event update", "campus"),
    "event_reminder": ("Event reminder", "campus"),
    "blood_emergency": ("Blood emergency", "safety"),
    "emergency": ("Emergency announcement", "safety"),
    "account": ("Account", "account"),
    "admin_task": ("Admin task", "account"),
}
TYPE_CHOICES = [(k, v[0]) for k, v in TYPES.items()]
PRIORITY_CHOICES = [("low", "Low"), ("normal", "Normal"), ("high", "High"), ("urgent", "Urgent")]


def category_of(ntype: str) -> str:
    return TYPES.get(ntype, ("", "service"))[1]


class Notification(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications")
    type = models.CharField(max_length=30, choices=TYPE_CHOICES)
    title = models.CharField(max_length=200)
    body = models.CharField(max_length=500, blank=True)
    link = models.CharField(max_length=200, blank=True, help_text="In-app path to open, e.g. /campus-fix/12")
    priority = models.CharField(max_length=8, choices=PRIORITY_CHOICES, default="normal")
    is_read = models.BooleanField(default=False)
    read_at = models.DateTimeField(null=True, blank=True)
    # Makes "notify once" safe to call repeatedly (e.g. 'your turn' for token 12, event reminders).
    dedupe_key = models.CharField(max_length=120, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [models.Index(fields=["user", "is_read", "-created_at"])]
        constraints = [
            models.UniqueConstraint(fields=["user", "dedupe_key"], condition=~Q(dedupe_key=""), name="unique_notification_dedupe"),
        ]

    @property
    def category(self):
        return category_of(self.type)

    def __str__(self):
        return f"{self.user_id}: {self.title}"


class NotificationPreference(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notification_preferences")
    in_app_service = models.BooleanField(default=True)
    in_app_campus = models.BooleanField(default=True)
    email_service = models.BooleanField(default=False)
    email_campus = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)
