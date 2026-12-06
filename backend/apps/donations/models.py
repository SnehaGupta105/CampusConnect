from django.conf import settings
from django.db import models

from apps.campuses.models import College

CATEGORY_CHOICES = [
    ("food", "Food"), ("clothes", "Clothes"), ("books", "Books"),
    ("stationery", "Stationery"), ("electronics", "Electronics"),
    ("furniture", "Furniture"), ("other", "Other"),
]

CONDITION_CHOICES = [
    ("new", "New"), ("like_new", "Like New"), ("good", "Good"), ("fair", "Fair"), ("poor", "Poor"),
]


class Donation(models.Model):
    STATUS_AVAILABLE = "available"
    STATUS_RESERVED = "reserved"
    STATUS_COLLECTED = "collected"
    STATUS_REMOVED = "removed"
    STATUS_CHOICES = [
        (STATUS_AVAILABLE, "Available"), (STATUS_RESERVED, "Reserved"),
        (STATUS_COLLECTED, "Collected"), (STATUS_REMOVED, "Removed"),
    ]

    donor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="donations")
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name="donations")

    title = models.CharField(max_length=150)
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES)
    description = models.TextField(blank=True)
    condition = models.CharField(max_length=10, choices=CONDITION_CHOICES, default="good")
    image = models.ImageField(upload_to="donations/", null=True, blank=True)
    quantity = models.PositiveSmallIntegerField(default=1)
    pickup_location = models.CharField(max_length=255)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default=STATUS_AVAILABLE)

    created_at = models.DateTimeField(auto_now_add=True)
    collected_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["college", "status"]), models.Index(fields=["category"])]

    def __str__(self):
        return f"{self.title} ({self.get_status_display()})"


class DonationRequest(models.Model):
    STATUS_PENDING = "pending"
    STATUS_APPROVED = "approved"
    STATUS_REJECTED = "rejected"
    STATUS_COMPLETED = "completed"
    STATUS_CHOICES = [
        (STATUS_PENDING, "Pending"), (STATUS_APPROVED, "Approved"),
        (STATUS_REJECTED, "Rejected"), (STATUS_COMPLETED, "Completed"),
    ]

    donation = models.ForeignKey(Donation, on_delete=models.CASCADE, related_name="requests")
    requester = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="donation_requests")
    message = models.CharField(max_length=255, blank=True)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default=STATUS_PENDING)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Request on {self.donation_id} by {self.requester_id} — {self.status}"
