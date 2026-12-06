from django.db import models


class College(models.Model):
    """
    A single onboarded institution. CampusConnect is multi-tenant at the
    DATA level: every scoped model (Department, Hostel, Complaint, etc.)
    carries a College FK, so one deployment/database serves many colleges
    while every query stays scoped to the right one.
    """
    name = models.CharField(max_length=255)
    code = models.CharField(max_length=20, unique=True, help_text="Short code, e.g. BBDU, NITM")
    address = models.TextField(blank=True)
    city = models.CharField(max_length=100, blank=True)
    state = models.CharField(max_length=100, blank=True)
    contact_email = models.EmailField(blank=True)
    contact_phone = models.CharField(max_length=20, blank=True)
    logo = models.ImageField(upload_to="colleges/logos/", null=True, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return f"{self.name} ({self.code})"


class Department(models.Model):
    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name="departments")
    name = models.CharField(max_length=150)
    code = models.CharField(max_length=20)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(fields=["college", "code"], name="unique_department_code_per_college")
        ]
        indexes = [models.Index(fields=["college", "is_active"])]

    def __str__(self):
        return f"{self.name} - {self.college.code}"


class Hostel(models.Model):
    HOSTEL_TYPE_CHOICES = [
        ("boys", "Boys"),
        ("girls", "Girls"),
        ("other", "Other"),
    ]

    college = models.ForeignKey(College, on_delete=models.CASCADE, related_name="hostels")
    name = models.CharField(max_length=150)
    hostel_type = models.CharField(max_length=10, choices=HOSTEL_TYPE_CHOICES, default="other")
    warden_name = models.CharField(max_length=150, blank=True)
    warden_contact = models.CharField(max_length=20, blank=True)
    address = models.CharField(max_length=255, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]
        indexes = [models.Index(fields=["college", "is_active"])]

    def __str__(self):
        return f"{self.name} ({self.college.code})"


class Room(models.Model):
    hostel = models.ForeignKey(Hostel, on_delete=models.CASCADE, related_name="rooms")
    room_number = models.CharField(max_length=20)
    floor = models.CharField(max_length=20, blank=True)
    capacity = models.PositiveSmallIntegerField(default=1)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["room_number"]
        constraints = [
            models.UniqueConstraint(fields=["hostel", "room_number"], name="unique_room_number_per_hostel")
        ]

    def __str__(self):
        return f"{self.hostel.name} - Room {self.room_number}"
