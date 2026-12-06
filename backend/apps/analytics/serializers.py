from rest_framework import serializers

from apps.accounts.models import AuditLog, Profile, Role
from apps.campuses.models import College, Department, Hostel
from apps.queues.models import QueueService


class AdminUserSerializer(serializers.ModelSerializer):
    user_id = serializers.IntegerField(source="user.id", read_only=True)
    email = serializers.EmailField(source="user.email", read_only=True)
    is_active = serializers.BooleanField(source="user.is_active", read_only=True)
    last_login = serializers.DateTimeField(source="user.last_login", read_only=True)
    date_joined = serializers.DateTimeField(source="user.date_joined", read_only=True)
    email_verified = serializers.BooleanField(source="user.is_email_verified", read_only=True)
    role = serializers.CharField(source="role.name", read_only=True)
    role_display = serializers.CharField(source="role.get_name_display", read_only=True)
    department_name = serializers.CharField(source="department.name", read_only=True, default=None)
    hostel_name = serializers.CharField(source="hostel.name", read_only=True, default=None)

    class Meta:
        model = Profile
        fields = ["id", "user_id", "full_name", "email", "role", "role_display", "department_name", "id_number", "is_hostel_resident",
                  "hostel_name", "verification_status", "is_active", "email_verified", "last_login", "date_joined"]


class AuditLogSerializer(serializers.ModelSerializer):
    actor_name = serializers.SerializerMethodField()
    actor_email = serializers.EmailField(source="actor.email", read_only=True, default=None)

    class Meta:
        model = AuditLog
        fields = ["id", "action", "actor_name", "actor_email", "target_description", "metadata", "created_at"]

    def get_actor_name(self, obj):
        return getattr(getattr(obj.actor, "profile", None), "full_name", None)


class CollegeSerializer(serializers.ModelSerializer):
    class Meta:
        model = College
        fields = ["id", "name", "code", "address", "city", "state", "contact_email", "contact_phone"]
        read_only_fields = ["id", "code"]


class DepartmentManageSerializer(serializers.ModelSerializer):
    people = serializers.SerializerMethodField()

    class Meta:
        model = Department
        fields = ["id", "name", "code", "is_active", "people"]

    def get_people(self, obj):
        return obj.profiles.count()

    def validate_code(self, v):
        v = v.strip().upper()
        college = self.context["request"].user.profile.college
        qs = Department.objects.filter(college=college, code=v)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("A department with this code already exists.")
        return v


class HostelManageSerializer(serializers.ModelSerializer):
    residents = serializers.SerializerMethodField()
    room_count = serializers.SerializerMethodField()

    class Meta:
        model = Hostel
        fields = ["id", "name", "hostel_type", "warden_name", "warden_contact", "address", "is_active", "residents", "room_count"]

    def get_residents(self, obj):
        return obj.residents.count()

    def get_room_count(self, obj):
        return obj.rooms.count()

    def validate_name(self, v):
        college = self.context["request"].user.profile.college
        qs = Hostel.objects.filter(college=college, name__iexact=v.strip())
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("A hostel with this name already exists.")
        return v.strip()


class QueueManageSerializer(serializers.ModelSerializer):
    tokens_issued = serializers.SerializerMethodField()

    class Meta:
        model = QueueService
        fields = ["id", "name", "prefix", "description", "location", "staff_role", "default_service_minutes", "status", "is_active", "tokens_issued"]

    def get_tokens_issued(self, obj):
        return obj.tokens.count()

    def validate_staff_role(self, v):
        if v and not Role.objects.filter(name=v).exists():
            raise serializers.ValidationError("Unknown role.")
        return v

    def validate_prefix(self, v):
        return v.strip().upper()

    def validate_name(self, v):
        college = self.context["request"].user.profile.college
        qs = QueueService.objects.filter(college=college, name__iexact=v.strip())
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("A queue with this name already exists.")
        return v.strip()


class RoomsBulkSerializer(serializers.Serializer):
    rooms = serializers.ListField(child=serializers.CharField(max_length=20, allow_blank=True), min_length=1, max_length=500)   # blanks are skipped by the view, so a pasted list with an empty line still works
