import re

from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from apps.campuses.models import College, Department, Hostel, Room
from .models import User, Role, Profile
from .services import determine_verification_status


STRONG_PASSWORD_RE = re.compile(
    r"^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s]).{8,}$"
)


def validate_strong_password(value):
    validate_password(value)  # Django's built-in validators (length, common, numeric-only, similarity)
    if not STRONG_PASSWORD_RE.match(value):
        raise serializers.ValidationError(
            "Password must be at least 8 characters and include an uppercase letter, "
            "a lowercase letter, a number, and a special character."
        )
    return value


class RegisterSerializer(serializers.Serializer):
    """
    Single API surface for the frontend's 4-step registration wizard — the
    frontend collects the steps in the UI, then submits one combined
    payload here. All four steps' fields are validated together so
    cross-field rules (hostel fields required only if hostel_resident,
    course/year required only for students, etc.) are enforced server-side
    and can't be bypassed by calling the API directly.
    """

    # Step 1 — personal
    full_name = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    phone = serializers.CharField(max_length=16)
    password = serializers.CharField(write_only=True, validators=[validate_strong_password])
    confirm_password = serializers.CharField(write_only=True)
    profile_photo = serializers.ImageField(required=False, allow_null=True)

    # Step 2 — academic / professional
    college = serializers.PrimaryKeyRelatedField(queryset=College.objects.filter(is_active=True))
    department = serializers.PrimaryKeyRelatedField(
        queryset=Department.objects.filter(is_active=True), required=False, allow_null=True
    )
    course = serializers.CharField(max_length=100, required=False, allow_blank=True)
    id_number = serializers.CharField(max_length=50)
    year_or_semester = serializers.CharField(max_length=20, required=False, allow_blank=True)

    # Step 3 — campus / hostel
    is_hostel_resident = serializers.BooleanField(default=False)
    hostel = serializers.PrimaryKeyRelatedField(
        queryset=Hostel.objects.filter(is_active=True), required=False, allow_null=True
    )
    room = serializers.PrimaryKeyRelatedField(
        queryset=Room.objects.filter(is_active=True), required=False, allow_null=True
    )

    # Step 4 — account type
    account_type = serializers.ChoiceField(choices=sorted(Role.SELF_REGISTERABLE))

    def validate_email(self, value):
        value = value.lower().strip()
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def validate_account_type(self, value):
        if value not in Role.SELF_REGISTERABLE:
            # e.g. someone POSTing account_type=admin directly
            raise serializers.ValidationError("This account type cannot be self-registered.")
        return value

    def validate(self, attrs):
        if attrs["password"] != attrs.pop("confirm_password"):
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})

        college = attrs["college"]
        department = attrs.get("department")

        # Validate official college email domain
        college_email = (college.contact_email or "").strip().lower()
        user_email = attrs["email"].strip().lower()

        if "@" not in college_email:
            raise serializers.ValidationError({
                "email": "Official college email is not configured. Contact administrator."
            })

        allowed_domain = college_email.rsplit("@", 1)[1]
        user_domain = user_email.rsplit("@", 1)[1]

        if user_domain != allowed_domain:
            raise serializers.ValidationError({
                "email": f"Please use your official college email (@{allowed_domain})."
            })

        if department and department.college_id != college.id:
            raise serializers.ValidationError({"department": "Department does not belong to the selected college."})

        if attrs["account_type"] == Role.STUDENT:
            if not attrs.get("course"):
                raise serializers.ValidationError({"course": "Course is required for students."})
            if not attrs.get("year_or_semester"):
                raise serializers.ValidationError({"year_or_semester": "Year/Semester is required for students."})
            if not department:
                raise serializers.ValidationError({"department": "Department is required for students."})

        if attrs.get("is_hostel_resident"):
            hostel = attrs.get("hostel")
            room = attrs.get("room")
            if not hostel:
                raise serializers.ValidationError({"hostel": "Hostel is required when hostel resident is Yes."})
            if hostel.college_id != college.id:
                raise serializers.ValidationError({"hostel": "Hostel does not belong to the selected college."})
            if room and room.hostel_id != hostel.id:
                raise serializers.ValidationError({"room": "Room does not belong to the selected hostel."})
        else:
            attrs["hostel"] = None
            attrs["room"] = None

        # Uniqueness of ID number within the same college
        if Profile.objects.filter(college=college, id_number=attrs["id_number"]).exists():
            raise serializers.ValidationError(
                {"id_number": "This Student/Employee ID is already registered at this college."}
            )

        return attrs

    @transaction.atomic
    def create(self, validated_data):
        role_name = validated_data["account_type"]
        role = Role.objects.get(name=role_name)

        user = User.objects.create_user(
            email=validated_data["email"],
            password=validated_data["password"],
            first_name=validated_data["full_name"].split(" ")[0][:150],
        )

        profile = Profile.objects.create(
            user=user,
            full_name=validated_data["full_name"],
            phone=validated_data["phone"],
            profile_photo=validated_data.get("profile_photo"),
            role=role,
            college=validated_data["college"],
            department=validated_data.get("department"),
            id_number=validated_data["id_number"],
            course=validated_data.get("course", ""),
            year_or_semester=validated_data.get("year_or_semester", ""),
            is_hostel_resident=validated_data.get("is_hostel_resident", False),
            hostel=validated_data.get("hostel"),
            room=validated_data.get("room"),
            verification_status=determine_verification_status(role_name),
        )
        user.profile = profile
        return user


class ProfileSummarySerializer(serializers.ModelSerializer):
    college_name = serializers.CharField(source="college.name", read_only=True)
    department_name = serializers.CharField(source="department.name", read_only=True, default=None)
    hostel_name = serializers.CharField(source="hostel.name", read_only=True, default=None)
    role = serializers.CharField(source="role.name", read_only=True)
    role_display = serializers.CharField(source="role.get_name_display", read_only=True)

    class Meta:
        model = Profile
        fields = [
            "full_name", "phone", "profile_photo",
            "role", "role_display",
            "college", "college_name", "department", "department_name",
            "course", "id_number", "year_or_semester",
            "is_hostel_resident", "hostel", "hostel_name", "room",
            "verification_status", "is_profile_complete",
        ]


class MeSerializer(serializers.ModelSerializer):
    profile = ProfileSummarySerializer(read_only=True)

    class Meta:
        model = User
        fields = ["id", "email", "is_email_verified", "date_joined", "profile"]


class ProfileUpdateSerializer(serializers.ModelSerializer):
    """Fields a user may edit about themselves post-registration. Role,
    college, id_number and verification fields are intentionally not
    editable here — changing those requires an admin action."""

    class Meta:
        model = Profile
        fields = ["full_name", "phone", "profile_photo", "course", "year_or_semester",
                   "is_hostel_resident", "hostel", "room"]

    def validate(self, attrs):
        hostel = attrs.get("hostel", getattr(self.instance, "hostel", None))
        room = attrs.get("room", getattr(self.instance, "room", None))
        is_resident = attrs.get("is_hostel_resident", getattr(self.instance, "is_hostel_resident", False))
        if is_resident and not hostel:
            raise serializers.ValidationError({"hostel": "Hostel is required when hostel resident is Yes."})
        if room and hostel and room.hostel_id != hostel.id:
            raise serializers.ValidationError({"room": "Room does not belong to the selected hostel."})
        return attrs


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    """
    Extends SimpleJWT's login serializer to:
    1. Authenticate by email (already configured via USERNAME_FIELD).
    2. Block login for privileged accounts still pending/rejected verification.
    3. Embed role + verification status as token claims for fast frontend routing.
    """

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        profile = getattr(user, "profile", None)
        if profile:
            token["role"] = profile.role.name
            token["college_id"] = profile.college_id
            token["verification_status"] = profile.verification_status
            token["full_name"] = profile.full_name
        return token

    def validate(self, attrs):
        data = super().validate(attrs)  # raises 401 on bad credentials first

        profile = getattr(self.user, "profile", None)
        if profile is None:
            raise serializers.ValidationError("Profile not found for this account. Contact support.")

        if profile.verification_status == Profile.VERIFICATION_PENDING:
            raise serializers.ValidationError(
                "Your account is pending verification by the Campus Administrator."
            )
        if profile.verification_status == Profile.VERIFICATION_REJECTED:
            raise serializers.ValidationError(
                "Your account verification was rejected. Contact the Campus Administrator."
            )
        if not self.user.is_active:
            raise serializers.ValidationError("This account has been deactivated.")

        data["user"] = MeSerializer(self.user).data
        return data


class ForgotPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField()


class ResetPasswordSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    new_password = serializers.CharField(validators=[validate_strong_password])
    confirm_password = serializers.CharField()

    def validate(self, attrs):
        if attrs["new_password"] != attrs["confirm_password"]:
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})
        return attrs


class ResendVerificationSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PendingVerificationSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(source="user.email", read_only=True)
    role_display = serializers.CharField(source="role.get_name_display", read_only=True)
    college_name = serializers.CharField(source="college.name", read_only=True)

    class Meta:
        model = Profile
        fields = [
            "id", "full_name", "email", "phone", "role_display", "college_name",
            "department", "id_number", "created_at", "verification_status",
        ]


class VerifyDecisionSerializer(serializers.Serializer):
    action = serializers.ChoiceField(choices=["approve", "reject"])
    reason = serializers.CharField(required=False, allow_blank=True, max_length=255)
