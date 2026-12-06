from django.conf import settings
from django.db import models

from apps.campuses.models import College, Hostel

KIND_CHOICES = [("rule", "Rule"), ("timing", "Timing"), ("contact", "Important contact")]


class HostelInfoItem(models.Model):
    """Rules, timings (gate closing, visiting hours...) and important contacts.
    Maintained by each college's hostel staff — nothing is pre-filled, so we
    never show rules that aren't actually yours."""
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name="hostel_info")
    hostel = models.ForeignKey(Hostel, on_delete=models.CASCADE, null=True, blank=True, related_name="info_items",
                               help_text="Blank = applies to every hostel in the college.")
    kind = models.CharField(max_length=10, choices=KIND_CHOICES)
    title = models.CharField(max_length=150)
    content = models.TextField(blank=True)
    phone = models.CharField(max_length=30, blank=True)
    sort_order = models.PositiveSmallIntegerField(default=0)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["kind", "sort_order", "id"]


class LeaveRequest(models.Model):
    TYPE_CHOICES = [("outing", "Day outing"), ("overnight", "Overnight stay out"), ("home_leave", "Home leave")]
    STATUS_PENDING, STATUS_APPROVED, STATUS_REJECTED, STATUS_CANCELLED = "pending", "approved", "rejected", "cancelled"
    STATUS_CHOICES = [(STATUS_PENDING, "Pending"), (STATUS_APPROVED, "Approved"), (STATUS_REJECTED, "Rejected"), (STATUS_CANCELLED, "Cancelled")]
    ACTIVE = (STATUS_PENDING, STATUS_APPROVED)

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="leave_requests")
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name="leave_requests")
    hostel = models.ForeignKey(Hostel, on_delete=models.SET_NULL, null=True, related_name="leave_requests")

    leave_type = models.CharField(max_length=12, choices=TYPE_CHOICES)
    from_at = models.DateTimeField()
    to_at = models.DateTimeField()
    destination = models.CharField(max_length=200)
    reason = models.CharField(max_length=300)

    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default=STATUS_PENDING)
    decision_note = models.CharField(max_length=300, blank=True)
    decided_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    decided_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["college", "status"])]


class RoomRequest(models.Model):
    TYPE_CHOICES = [("room_change", "Room change"), ("key", "Key issue / replacement"), ("furniture", "Furniture"), ("other", "Other")]
    STATUS_PENDING, STATUS_APPROVED, STATUS_REJECTED, STATUS_COMPLETED = "pending", "approved", "rejected", "completed"
    STATUS_CHOICES = [(STATUS_PENDING, "Pending"), (STATUS_APPROVED, "Approved"), (STATUS_REJECTED, "Rejected"), (STATUS_COMPLETED, "Completed")]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="room_requests")
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name="room_requests")
    hostel = models.ForeignKey(Hostel, on_delete=models.SET_NULL, null=True, related_name="room_requests")

    request_type = models.CharField(max_length=12, choices=TYPE_CHOICES)
    description = models.TextField()
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default=STATUS_PENDING)
    response = models.CharField(max_length=300, blank=True)
    handled_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    handled_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["college", "status"])]
