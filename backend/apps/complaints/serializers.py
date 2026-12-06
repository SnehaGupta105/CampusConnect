from rest_framework import serializers
from .models import Complaint, ComplaintUpdate


class ComplaintUpdateSerializer(serializers.ModelSerializer):
    actor_name = serializers.SerializerMethodField()

    class Meta:
        model = ComplaintUpdate
        fields = ["id", "actor_name", "old_status", "new_status", "note", "created_at"]

    def get_actor_name(self, obj):
        if not obj.actor:
            return None
        return getattr(getattr(obj.actor, "profile", None), "full_name", obj.actor.email)


class ComplaintListSerializer(serializers.ModelSerializer):
    reporter_name = serializers.CharField(source="reporter.profile.full_name", read_only=True)
    assigned_to_name = serializers.SerializerMethodField()

    class Meta:
        model = Complaint
        fields = [
            "id", "title", "category", "location", "building", "room", "priority", "status",
            "reporter_name", "assigned_to_name", "created_at", "updated_at",
        ]

    def get_assigned_to_name(self, obj):
        if not obj.assigned_to:
            return None
        return getattr(getattr(obj.assigned_to, "profile", None), "full_name", obj.assigned_to.email)


class ComplaintDetailSerializer(ComplaintListSerializer):
    updates = ComplaintUpdateSerializer(many=True, read_only=True)
    reporter_email = serializers.EmailField(source="reporter.email", read_only=True)

    class Meta(ComplaintListSerializer.Meta):
        fields = ComplaintListSerializer.Meta.fields + ["description", "image", "reporter_email", "updates"]


class ComplaintCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Complaint
        fields = ["id", "title", "description", "category", "location", "building", "room", "image", "priority", "used_ai_suggestion"]
        read_only_fields = ["id"]

    def validate_title(self, value):
        if len(value.strip()) < 5:
            raise serializers.ValidationError("Title must be at least 5 characters.")
        return value


class AssignComplaintSerializer(serializers.Serializer):
    assigned_to = serializers.IntegerField(required=False)


class ComplaintNoteSerializer(serializers.Serializer):
    note = serializers.CharField(required=False, allow_blank=True, max_length=500)
