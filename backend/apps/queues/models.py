from django.conf import settings
from django.db import models
from django.db.models import Q

from apps.campuses.models import College


class QueueService(models.Model):
    """A campus office/desk that runs a virtual queue (Account Office,
    T&P Cell, Hostel Office, ...). Scoped to a college."""
    STATUS_OPEN = "open"
    STATUS_PAUSED = "paused"
    STATUS_CLOSED = "closed"
    STATUS_CHOICES = [(STATUS_OPEN, "Open"), (STATUS_PAUSED, "Paused"), (STATUS_CLOSED, "Closed")]

    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name="queue_services")
    name = models.CharField(max_length=100)
    prefix = models.CharField(max_length=2, help_text="Token letter(s), e.g. 'A' -> A1, A2...")
    description = models.CharField(max_length=255, blank=True)
    location = models.CharField(max_length=150, blank=True)
    staff_role = models.CharField(
        max_length=30, blank=True,
        help_text="Role allowed to operate this queue (e.g. account_office). Blank = administrators only.",
    )
    default_service_minutes = models.PositiveSmallIntegerField(
        default=6, help_text="Used for wait estimates until real service times are available today."
    )
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default=STATUS_OPEN)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]
        constraints = [models.UniqueConstraint(fields=["college", "name"], name="unique_queue_name_per_college")]

    def __str__(self):
        return f"{self.name} ({self.college.code})"


class QueueToken(models.Model):
    STATUS_WAITING = "waiting"
    STATUS_SERVING = "serving"
    STATUS_SERVED = "served"
    STATUS_SKIPPED = "skipped"
    STATUS_CANCELLED = "cancelled"
    STATUS_EXPIRED = "expired"
    STATUS_CHOICES = [
        (STATUS_WAITING, "Waiting"), (STATUS_SERVING, "Now Serving"), (STATUS_SERVED, "Served"),
        (STATUS_SKIPPED, "Skipped"), (STATUS_CANCELLED, "Cancelled"), (STATUS_EXPIRED, "Expired"),
    ]
    ACTIVE_STATUSES = (STATUS_WAITING, STATUS_SERVING)

    service = models.ForeignKey(QueueService, on_delete=models.CASCADE, related_name="tokens")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="queue_tokens")
    queue_date = models.DateField(help_text="Tokens restart from 1 every day.")
    number = models.PositiveIntegerField()
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default=STATUS_WAITING)
    purpose = models.CharField(max_length=150, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    called_at = models.DateTimeField(null=True, blank=True)
    finished_at = models.DateTimeField(null=True, blank=True)

    feedback_rating = models.PositiveSmallIntegerField(null=True, blank=True)
    feedback_comment = models.CharField(max_length=300, blank=True)

    class Meta:
        ordering = ["queue_date", "number"]
        constraints = [
            models.UniqueConstraint(fields=["service", "queue_date", "number"], name="unique_token_number_per_day"),
            # A person can hold only one live token per service.
            models.UniqueConstraint(
                fields=["service", "user"], condition=Q(status__in=["waiting", "serving"]),
                name="one_active_token_per_user_per_service",
            ),
        ]
        indexes = [models.Index(fields=["service", "queue_date", "status"])]

    @property
    def label(self):
        return f"{self.service.prefix}{self.number}"

    def __str__(self):
        return f"{self.label} ({self.status})"
