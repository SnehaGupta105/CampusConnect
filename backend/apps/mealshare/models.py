from django.conf import settings
from django.db import models

from apps.campuses.models import College

FOOD_TYPE_CHOICES = [("veg", "Vegetarian"), ("non_veg", "Non-Vegetarian")]

SOURCE_CHOICES = [
    ("hostel_mess", "Extra Hostel/Mess Food"),
    ("event_surplus", "Event Surplus"),
    ("packed_meal", "Packed Meal"),
    ("other", "Other"),
]


class FoodShare(models.Model):
    STATUS_AVAILABLE = "available"
    STATUS_RESERVED = "reserved"
    STATUS_COLLECTED = "collected"
    STATUS_EXPIRED = "expired"
    STATUS_CHOICES = [
        (STATUS_AVAILABLE, "Available"), (STATUS_RESERVED, "Reserved"),
        (STATUS_COLLECTED, "Collected"), (STATUS_EXPIRED, "Expired"),
    ]

    sharer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="food_shares")
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name="food_shares")

    title = models.CharField(max_length=150)
    description = models.TextField(blank=True)
    source = models.CharField(max_length=20, choices=SOURCE_CHOICES, default="other")
    food_type = models.CharField(max_length=10, choices=FOOD_TYPE_CHOICES)
    quantity_servings = models.PositiveSmallIntegerField(help_text="Approximate number of servings/people it can feed.")
    pickup_location = models.CharField(max_length=255)
    consume_before = models.DateTimeField(help_text="Food safety cutoff — listing auto-expires after this.")
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default=STATUS_AVAILABLE)

    created_at = models.DateTimeField(auto_now_add=True)
    collected_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["college", "status"]), models.Index(fields=["consume_before"])]

    def __str__(self):
        return f"{self.title} ({self.get_status_display()})"


class FoodRequest(models.Model):
    STATUS_PENDING = "pending"
    STATUS_APPROVED = "approved"
    STATUS_REJECTED = "rejected"
    STATUS_COMPLETED = "completed"
    STATUS_CHOICES = [
        (STATUS_PENDING, "Pending"), (STATUS_APPROVED, "Approved"),
        (STATUS_REJECTED, "Rejected"), (STATUS_COMPLETED, "Completed"),
    ]

    food_share = models.ForeignKey(FoodShare, on_delete=models.CASCADE, related_name="requests")
    requester = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="food_requests")
    message = models.CharField(max_length=255, blank=True)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default=STATUS_PENDING)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Request on {self.food_share_id} by {self.requester_id} — {self.status}"
