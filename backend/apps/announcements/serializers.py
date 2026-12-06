from rest_framework import serializers

from apps.accounts.models import Role
from apps.campuses.models import Department, Hostel
from . import services
from .models import Announcement, HOSTEL_SCOPE_CHOICES, TYPE_CHOICES


class AnnouncementSerializer(serializers.ModelSerializer):
    type_label = serializers.CharField(source="get_type_display", read_only=True)
    author_name = serializers.SerializerMethodField()
    author_role = serializers.SerializerMethodField()
    departments = serializers.SerializerMethodField()
    roles = serializers.SerializerMethodField()
    hostels = serializers.SerializerMethodField()
    is_read = serializers.SerializerMethodField()
    can_manage = serializers.SerializerMethodField()

    class Meta:
        model = Announcement
        fields = [
            "id", "title", "body", "type", "type_label", "author_name", "author_role",
            "hostel_scope", "departments", "roles", "hostels",
            "is_pinned", "expires_at", "is_active", "created_at", "is_read", "can_manage",
        ]

    def _read_ids(self):
        ctx = self.context
        if "_read_ids" not in ctx:
            from .models import AnnouncementRead
            ctx["_read_ids"] = set(AnnouncementRead.objects.filter(user=ctx["request"].user).values_list("announcement_id", flat=True))
        return ctx["_read_ids"]

    def get_author_name(self, obj):
        return getattr(getattr(obj.author, "profile", None), "full_name", None)

    def get_author_role(self, obj):
        p = getattr(obj.author, "profile", None)
        return p.role.get_name_display() if p else None

    def get_departments(self, obj):
        return [d.name for d in obj.target_departments.all()]

    def get_roles(self, obj):
        return [r.get_name_display() for r in obj.target_roles.all()]

    def get_hostels(self, obj):
        return [h.name for h in obj.target_hostels.all()]

    def get_is_read(self, obj):
        return obj.id in self._read_ids()

    def get_can_manage(self, obj):
        return services.can_manage(self.context["request"].user, obj)


class AnnouncementCreateSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=200)
    body = serializers.CharField(max_length=5000)
    type = serializers.ChoiceField(choices=[t for t, _ in TYPE_CHOICES])
    hostel_scope = serializers.ChoiceField(choices=[s for s, _ in HOSTEL_SCOPE_CHOICES], default="any")
    target_departments = serializers.PrimaryKeyRelatedField(many=True, queryset=Department.objects.all(), required=False)
    target_roles = serializers.SlugRelatedField(many=True, slug_field="name", queryset=Role.objects.all(), required=False)
    target_hostels = serializers.PrimaryKeyRelatedField(many=True, queryset=Hostel.objects.all(), required=False)
    is_pinned = serializers.BooleanField(default=False)
    expires_at = serializers.DateTimeField(required=False, allow_null=True)

    def validate_expires_at(self, v):
        from django.utils import timezone
        if v and v <= timezone.now():
            raise serializers.ValidationError("Expiry must be in the future.")
        return v

    def validate_title(self, v):
        if len(v.strip()) < 4:
            raise serializers.ValidationError("Title is too short.")
        return v


class AudienceSerializer(serializers.Serializer):
    type = serializers.ChoiceField(choices=[t for t, _ in TYPE_CHOICES], default="general")
    hostel_scope = serializers.ChoiceField(choices=[s for s, _ in HOSTEL_SCOPE_CHOICES], default="any")
    target_departments = serializers.PrimaryKeyRelatedField(many=True, queryset=Department.objects.all(), required=False)
    target_roles = serializers.SlugRelatedField(many=True, slug_field="name", queryset=Role.objects.all(), required=False)
    target_hostels = serializers.PrimaryKeyRelatedField(many=True, queryset=Hostel.objects.all(), required=False)
