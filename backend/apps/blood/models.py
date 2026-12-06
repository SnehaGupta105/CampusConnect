from django.conf import settings
from django.db import models

from apps.campuses.models import College

BLOOD_GROUP_CHOICES = [
    ("A+", "A+"), ("A-", "A-"), ("B+", "B+"), ("B-", "B-"),
    ("AB+", "AB+"), ("AB-", "AB-"), ("O+", "O+"), ("O-", "O-"),
]

URGENCY_CHOICES = [("normal", "Normal"), ("urgent", "Urgent"), ("emergency", "Emergency")]


class BloodDonor(models.Model):
    """A user's standing offer to donate. Availability toggles rather than
    deleting the record so donation history is preserved."""
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="blood_donor_profile")
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name="blood_donors")
    blood_group = models.CharField(max_length=3, choices=BLOOD_GROUP_CHOICES)
    is_available = models.BooleanField(default=True)
    last_donated_at = models.DateField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["college", "blood_group", "is_available"])]

    def __str__(self):
        return f"{self.user.email} ({self.blood_group})"


class BloodRequest(models.Model):
    STATUS_OPEN = "open"
    STATUS_FULFILLED = "fulfilled"
    STATUS_CLOSED = "closed"
    STATUS_CHOICES = [(STATUS_OPEN, "Open"), (STATUS_FULFILLED, "Fulfilled"), (STATUS_CLOSED, "Closed")]

    requester = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="blood_requests")
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name="blood_requests")

    blood_group_needed = models.CharField(max_length=3, choices=BLOOD_GROUP_CHOICES)
    units_needed = models.PositiveSmallIntegerField(default=1)
    patient_name = models.CharField(max_length=150, blank=True)
    hospital = models.CharField(max_length=200, blank=True)
    urgency = models.CharField(max_length=10, choices=URGENCY_CHOICES, default="normal")
    contact_note = models.CharField(max_length=255, blank=True, help_text="Extra instructions for responders.")
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default=STATUS_OPEN)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["college", "status"]), models.Index(fields=["blood_group_needed"])]

    def __str__(self):
        return f"Need {self.blood_group_needed} x{self.units_needed} ({self.get_urgency_display()})"


class BloodResponse(models.Model):
    """A donor volunteering for a specific request. Contact details are only
    ever shown to the requester for responses on their own request — the
    donor's deliberate opt-in to be contacted, not a public directory."""
    STATUS_OFFERED = "offered"
    STATUS_CONFIRMED = "confirmed"
    STATUS_DECLINED = "declined"
    STATUS_CHOICES = [(STATUS_OFFERED, "Offered"), (STATUS_CONFIRMED, "Confirmed"), (STATUS_DECLINED, "Declined")]

    request = models.ForeignKey(BloodRequest, on_delete=models.CASCADE, related_name="responses")
    donor = models.ForeignKey(BloodDonor, on_delete=models.CASCADE, related_name="responses")
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default=STATUS_OFFERED)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [models.UniqueConstraint(fields=["request", "donor"], name="unique_donor_response_per_request")]

    def __str__(self):
        return f"{self.donor_id} -> request {self.request_id} ({self.status})"
