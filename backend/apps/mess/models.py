from django.conf import settings
from django.db import models
from django.db.models import Q

from apps.campuses.models import College, Hostel

MEAL_CHOICES = [("breakfast", "Breakfast"), ("lunch", "Lunch"), ("snacks", "Snacks"), ("dinner", "Dinner")]
MEALS = [m for m, _ in MEAL_CHOICES]
WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


class MessMenuItem(models.Model):
    """One meal on one weekday. hostel=NULL means 'every hostel in the college';
    a hostel-specific row overrides it for that hostel."""
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name="mess_menu")
    hostel = models.ForeignKey(Hostel, on_delete=models.CASCADE, null=True, blank=True, related_name="mess_menu")
    weekday = models.PositiveSmallIntegerField(help_text="0 = Monday … 6 = Sunday")
    meal = models.CharField(max_length=10, choices=MEAL_CHOICES)
    items = models.TextField(help_text="One dish per line or comma-separated.")

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["college", "weekday", "meal"], condition=Q(hostel__isnull=True), name="uniq_menu_college_wide"),
            models.UniqueConstraint(fields=["college", "hostel", "weekday", "meal"], condition=Q(hostel__isnull=False), name="uniq_menu_per_hostel"),
        ]
        ordering = ["weekday", "meal"]


class MessTiming(models.Model):
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name="mess_timings")
    hostel = models.ForeignKey(Hostel, on_delete=models.CASCADE, null=True, blank=True, related_name="mess_timings")
    meal = models.CharField(max_length=10, choices=MEAL_CHOICES)
    start_time = models.TimeField()
    end_time = models.TimeField()

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["college", "meal"], condition=Q(hostel__isnull=True), name="uniq_timing_college_wide"),
            models.UniqueConstraint(fields=["college", "hostel", "meal"], condition=Q(hostel__isnull=False), name="uniq_timing_per_hostel"),
        ]


class MessFeedback(models.Model):
    KIND_FEEDBACK, KIND_COMPLAINT = "feedback", "complaint"
    KIND_CHOICES = [(KIND_FEEDBACK, "Feedback"), (KIND_COMPLAINT, "Food complaint")]
    CATEGORY_CHOICES = [("quality", "Food quality"), ("hygiene", "Hygiene"), ("quantity", "Quantity"), ("other", "Other")]
    STATUS_CHOICES = [("open", "Open"), ("acknowledged", "Acknowledged"), ("resolved", "Resolved")]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="mess_feedback")
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name="mess_feedback")
    hostel = models.ForeignKey(Hostel, on_delete=models.SET_NULL, null=True, related_name="mess_feedback")

    kind = models.CharField(max_length=10, choices=KIND_CHOICES)
    meal = models.CharField(max_length=10, choices=MEAL_CHOICES, blank=True)
    date = models.DateField()
    rating = models.PositiveSmallIntegerField(null=True, blank=True)
    category = models.CharField(max_length=10, choices=CATEGORY_CHOICES, blank=True)
    comment = models.TextField(blank=True)

    status = models.CharField(max_length=12, choices=STATUS_CHOICES, default="open")
    response = models.CharField(max_length=500, blank=True)
    responded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    responded_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(fields=["user", "meal", "date"], condition=Q(kind="feedback"), name="one_feedback_per_meal_per_day"),
        ]
        indexes = [models.Index(fields=["college", "kind", "status"])]


class FoodWasteLog(models.Model):
    """What the mess prepared, what was left, and what happened to it. Any
    leftover that went to MealShare counts as rescued, not wasted."""
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name="food_waste_logs")
    hostel = models.ForeignKey(Hostel, on_delete=models.CASCADE, null=True, blank=True, related_name="food_waste_logs")
    date = models.DateField()
    meal = models.CharField(max_length=10, choices=MEAL_CHOICES)
    prepared_servings = models.PositiveIntegerField()
    leftover_servings = models.PositiveIntegerField()
    shared_servings = models.PositiveIntegerField(default=0, help_text="Leftover servings posted to MealShare.")
    food_share = models.ForeignKey("mealshare.FoodShare", on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    note = models.CharField(max_length=200, blank=True)
    logged_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-date", "-created_at"]

    @property
    def wasted_servings(self):
        return max(0, self.leftover_servings - self.shared_servings)
