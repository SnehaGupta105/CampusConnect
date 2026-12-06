from django.conf import settings
from django.db import models

from apps.campuses.models import College

TYPE_CHOICES = [
    ("event", "Event"), ("workshop", "Workshop"), ("seminar", "Seminar"), ("hackathon", "Hackathon"),
    ("placement", "Placement Event"), ("club", "Club Activity"), ("other", "Other"),
]
# Who may organise each type (administrators can organise anything).
ORGANISER_ROLES = {
    "event": {"faculty", "tp_cell", "admin"}, "workshop": {"faculty", "tp_cell", "admin"},
    "seminar": {"faculty", "tp_cell", "admin"}, "hackathon": {"faculty", "tp_cell", "admin"},
    "placement": {"tp_cell", "admin"}, "club": {"faculty", "admin"}, "other": {"faculty", "tp_cell", "admin"},
}


class Event(models.Model):
    STATUS_SCHEDULED, STATUS_CANCELLED = "scheduled", "cancelled"
    STATUS_CHOICES = [(STATUS_SCHEDULED, "Scheduled"), (STATUS_CANCELLED, "Cancelled")]

    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name="events")
    organizer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="organized_events")

    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    type = models.CharField(max_length=15, choices=TYPE_CHOICES, default="event")
    club = models.CharField(max_length=100, blank=True, help_text="Club or society organising this, if any.")
    venue = models.CharField(max_length=200)
    starts_at = models.DateTimeField()
    ends_at = models.DateTimeField()

    registration_required = models.BooleanField(default=True)
    registration_deadline = models.DateTimeField(null=True, blank=True)
    capacity = models.PositiveIntegerField(null=True, blank=True, help_text="Blank = unlimited.")

    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default=STATUS_SCHEDULED)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["starts_at"]
        indexes = [models.Index(fields=["college", "starts_at"]), models.Index(fields=["type"])]

    def __str__(self):
        return f"{self.title} ({self.starts_at:%Y-%m-%d})"


class EventRegistration(models.Model):
    STATUS_REGISTERED, STATUS_WAITLISTED, STATUS_CANCELLED = "registered", "waitlisted", "cancelled"
    STATUS_CHOICES = [(STATUS_REGISTERED, "Registered"), (STATUS_WAITLISTED, "Waitlisted"), (STATUS_CANCELLED, "Cancelled")]

    event = models.ForeignKey(Event, on_delete=models.CASCADE, related_name="registrations")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="event_registrations")
    status = models.CharField(max_length=12, choices=STATUS_CHOICES, default=STATUS_REGISTERED)
    joined_at = models.DateTimeField(help_text="When they (re)joined; orders the waitlist.")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["event", "user"], name="unique_registration_per_event")]
        ordering = ["joined_at"]
