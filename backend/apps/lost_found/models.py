from django.conf import settings
from django.db import models

from apps.campuses.models import College

CATEGORY_CHOICES = [
    ("electronics", "Electronics"),
    ("documents", "Documents & ID Cards"),
    ("bags", "Bags"),
    ("clothing", "Clothing"),
    ("accessories", "Accessories (wallet, keys, jewelry)"),
    ("books", "Books & Stationery"),
    ("other", "Other"),
]


class LostItem(models.Model):
    STATUS_OPEN = "open"
    STATUS_MATCHED = "matched"
    STATUS_CLAIMED = "claimed"
    STATUS_CLOSED = "closed"
    STATUS_CHOICES = [
        (STATUS_OPEN, "Open"), (STATUS_MATCHED, "Possible Match Found"),
        (STATUS_CLAIMED, "Claimed"), (STATUS_CLOSED, "Closed"),
    ]

    reporter = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="lost_items")
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name="lost_items")

    item_name = models.CharField(max_length=150)
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES)
    description = models.TextField(blank=True)
    image = models.ImageField(upload_to="lost_found/lost/", null=True, blank=True)
    location = models.CharField(max_length=255)
    lost_at = models.DateTimeField()
    identifying_details = models.TextField(
        blank=True, help_text="Private details only the true owner would know — used to verify claims."
    )
    image_hash = models.CharField(max_length=16, blank=True)   # perceptual hash, see ai_services/images.py
    image_hist = models.JSONField(null=True, blank=True)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default=STATUS_OPEN)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["college", "status"]), models.Index(fields=["category"])]

    def __str__(self):
        return f"Lost: {self.item_name}"


class FoundItem(models.Model):
    STATUS_OPEN = "open"
    STATUS_MATCHED = "matched"
    STATUS_CLAIMED = "claimed"
    STATUS_HANDED_OVER = "handed_over"
    STATUS_CHOICES = [
        (STATUS_OPEN, "Open"), (STATUS_MATCHED, "Possible Match Found"),
        (STATUS_CLAIMED, "Claimed"), (STATUS_HANDED_OVER, "Handed Over"),
    ]

    finder = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="found_items")
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name="found_items")

    item_name = models.CharField(max_length=150)
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES)
    description = models.TextField(blank=True)
    image = models.ImageField(upload_to="lost_found/found/", null=True, blank=True)
    location = models.CharField(max_length=255)
    found_at = models.DateTimeField()
    identifying_details = models.TextField(blank=True)
    image_hash = models.CharField(max_length=16, blank=True)
    image_hist = models.JSONField(null=True, blank=True)
    holding_location = models.CharField(
        max_length=255, blank=True, help_text="Where the item is currently being kept (e.g. security office)."
    )
    status = models.CharField(max_length=15, choices=STATUS_CHOICES, default=STATUS_OPEN)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["college", "status"]), models.Index(fields=["category"])]

    def __str__(self):
        return f"Found: {self.item_name}"


class LostFoundMatch(models.Model):
    STATUS_SUGGESTED = "suggested"
    STATUS_CONFIRMED = "confirmed"
    STATUS_REJECTED = "rejected"
    STATUS_CHOICES = [
        (STATUS_SUGGESTED, "Suggested"), (STATUS_CONFIRMED, "Confirmed"), (STATUS_REJECTED, "Rejected"),
    ]

    lost_item = models.ForeignKey(LostItem, on_delete=models.CASCADE, related_name="matches")
    found_item = models.ForeignKey(FoundItem, on_delete=models.CASCADE, related_name="matches")
    score = models.FloatField(help_text="0.0–1.0 similarity score used to rank suggested matches.")
    breakdown = models.JSONField(default=dict, blank=True, help_text="Per-signal scores and the reasons shown to users.")
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default=STATUS_SUGGESTED)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-score"]
        constraints = [models.UniqueConstraint(fields=["lost_item", "found_item"], name="unique_lost_found_pair")]

    def __str__(self):
        return f"Match({self.lost_item_id}, {self.found_item_id}) = {self.score:.2f}"


class ClaimRequest(models.Model):
    STATUS_PENDING = "pending"
    STATUS_APPROVED = "approved"
    STATUS_REJECTED = "rejected"
    STATUS_COMPLETED = "completed"
    STATUS_CHOICES = [
        (STATUS_PENDING, "Pending"), (STATUS_APPROVED, "Approved"),
        (STATUS_REJECTED, "Rejected"), (STATUS_COMPLETED, "Handed Over"),
    ]

    found_item = models.ForeignKey(FoundItem, on_delete=models.CASCADE, related_name="claim_requests")
    claimant = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="claim_requests")
    lost_item = models.ForeignKey(LostItem, on_delete=models.SET_NULL, null=True, blank=True, related_name="claim_requests")

    verification_answer = models.TextField(help_text="Claimant's answer proving ownership.")
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default=STATUS_PENDING)
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="reviewed_claims"
    )
    review_note = models.CharField(max_length=255, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Claim on FoundItem({self.found_item_id}) by {self.claimant_id} — {self.status}"
