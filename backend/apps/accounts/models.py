from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models
from django.core.validators import RegexValidator

from apps.campuses.models import College, Department, Hostel, Room


class UserManager(BaseUserManager):
    """Custom manager because we use email as the login identifier, not username."""

    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError("Users must have an email address")
        email = self.normalize_email(email)
        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("is_active", True)
        if extra_fields.get("is_staff") is not True:
            raise ValueError("Superuser must have is_staff=True.")
        if extra_fields.get("is_superuser") is not True:
            raise ValueError("Superuser must have is_superuser=True.")
        user = self.create_user(email, password, **extra_fields)
        return user


class User(AbstractUser):
    """
    Custom user: email is the login identifier. `username` from AbstractUser
    is kept internally (auto-derived from email) purely because a lot of
    Django/DRF tooling assumes it exists, but nothing in the app logs in
    with it.
    """
    username = models.CharField(max_length=150, unique=True, blank=True)
    email = models.EmailField(unique=True)
    is_email_verified = models.BooleanField(default=False)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = []

    objects = UserManager()

    def save(self, *args, **kwargs):
        if not self.username:
            # derive a unique-enough username from the email local part + pk-independent suffix
            base = self.email.split("@")[0][:140]
            self.username = f"{base}-{self.pk or ''}" if User.objects.filter(username=base).exclude(pk=self.pk).exists() else base
        super().save(*args, **kwargs)

    def __str__(self):
        return self.email


class Role(models.Model):
    """
    RBAC role catalogue. Data-driven (not hardcoded choices on Profile) so
    new roles/permission tiers can be added later without a migration
    touching every dependent table. `is_privileged` roles require explicit
    admin verification before the account becomes active; `STUDENT` never
    does. `ADMIN` is never selectable at registration time (enforced in
    the serializer, not just here).
    """
    STUDENT = "student"
    FACULTY = "faculty"
    TP_CELL = "tp_cell"
    ACCOUNT_OFFICE = "account_office"
    HOSTEL_STAFF = "hostel_staff"
    MESS_STAFF = "mess_staff"
    MAINTENANCE_STAFF = "maintenance_staff"
    ADMIN = "admin"

    ROLE_CHOICES = [
        (STUDENT, "Student"),
        (FACULTY, "Faculty"),
        (TP_CELL, "T&P Cell"),
        (ACCOUNT_OFFICE, "Account Office"),
        (HOSTEL_STAFF, "Hostel Staff"),
        (MESS_STAFF, "Mess Staff"),
        (MAINTENANCE_STAFF, "Maintenance Staff"),
        (ADMIN, "Admin"),
    ]

    # Roles a normal user is allowed to pick during self-registration.
    SELF_REGISTERABLE = {STUDENT, FACULTY, TP_CELL, ACCOUNT_OFFICE, HOSTEL_STAFF, MESS_STAFF, MAINTENANCE_STAFF}
    # Of those, the ones that require admin approval before becoming active.
    PRIVILEGED = {FACULTY, TP_CELL, ACCOUNT_OFFICE, HOSTEL_STAFF, MESS_STAFF, MAINTENANCE_STAFF}

    name = models.CharField(max_length=30, choices=ROLE_CHOICES, unique=True)
    is_privileged = models.BooleanField(default=False)
    description = models.CharField(max_length=255, blank=True)

    def __str__(self):
        return self.get_name_display()


class Profile(models.Model):
    VERIFICATION_PENDING = "pending"
    VERIFICATION_APPROVED = "approved"
    VERIFICATION_REJECTED = "rejected"
    VERIFICATION_NOT_REQUIRED = "not_required"

    VERIFICATION_STATUS_CHOICES = [
        (VERIFICATION_PENDING, "Pending"),
        (VERIFICATION_APPROVED, "Approved"),
        (VERIFICATION_REJECTED, "Rejected"),
        (VERIFICATION_NOT_REQUIRED, "Not Required"),
    ]

    phone_validator = RegexValidator(
        regex=r"^\+?[0-9]{7,15}$", message="Enter a valid phone number."
    )

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="profile")
    full_name = models.CharField(max_length=150)
    phone = models.CharField(max_length=16, validators=[phone_validator])
    profile_photo = models.ImageField(upload_to="profile_photos/", null=True, blank=True)

    role = models.ForeignKey(Role, on_delete=models.PROTECT, related_name="profiles")
    college = models.ForeignKey(College, on_delete=models.PROTECT, related_name="profiles")
    department = models.ForeignKey(
        Department, on_delete=models.SET_NULL, null=True, blank=True, related_name="profiles"
    )

    # Academic / professional identifiers
    id_number = models.CharField(
        max_length=50, help_text="Student ID or Employee ID depending on role"
    )
    course = models.CharField(max_length=100, blank=True)
    year_or_semester = models.CharField(max_length=20, blank=True)

    # Hostel residency
    is_hostel_resident = models.BooleanField(default=False)
    hostel = models.ForeignKey(Hostel, on_delete=models.SET_NULL, null=True, blank=True, related_name="residents")
    room = models.ForeignKey(Room, on_delete=models.SET_NULL, null=True, blank=True, related_name="occupants")

    verification_status = models.CharField(
        max_length=20, choices=VERIFICATION_STATUS_CHOICES, default=VERIFICATION_NOT_REQUIRED
    )
    verified_by = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True, related_name="verifications_performed"
    )
    verified_at = models.DateTimeField(null=True, blank=True)
    rejection_reason = models.CharField(max_length=255, blank=True)

    is_profile_complete = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [
            models.Index(fields=["college", "role"]),
            models.Index(fields=["verification_status"]),
        ]
        constraints = [
            models.UniqueConstraint(fields=["college", "id_number"], name="unique_id_number_per_college")
        ]

    def __str__(self):
        return f"{self.full_name} ({self.role.name}) - {self.college.code}"

    @property
    def is_account_active(self):
        """Whether this account is allowed to log in and use the platform."""
        return self.verification_status in (self.VERIFICATION_APPROVED, self.VERIFICATION_NOT_REQUIRED)


class AuditLog(models.Model):
    """
    Minimal audit trail, expanded further in later phases (complaint
    assignment, admin actions on other modules, etc). Phase 1 records
    identity/verification-relevant events.
    """
    actor = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, related_name="audit_actions")
    action = models.CharField(max_length=100)
    target_description = models.CharField(max_length=255, blank=True)
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.action} by {self.actor} at {self.created_at}"
