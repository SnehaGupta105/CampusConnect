from rest_framework import serializers

from .models import CATEGORY_CHOICES, DirectoryEntry, FAQ, SupportRequest


class DirectoryEntrySerializer(serializers.ModelSerializer):
    category_label = serializers.CharField(source="get_category_display", read_only=True)

    class Meta:
        model = DirectoryEntry
        fields = ["id", "name", "category", "category_label", "description", "location", "hours", "phone", "email", "route_path"]


class FAQSerializer(serializers.ModelSerializer):
    category_label = serializers.CharField(source="get_category_display", read_only=True)

    class Meta:
        model = FAQ
        fields = ["id", "category", "category_label", "question", "answer"]


class SuggestQuerySerializer(serializers.Serializer):
    query = serializers.CharField(min_length=3, max_length=500)


class SupportRequestSerializer(serializers.ModelSerializer):
    """Identity is hidden from responders when the request is anonymous.
    The submitter always sees their own requests (and the reply)."""
    mine = serializers.SerializerMethodField()
    requester_name = serializers.SerializerMethodField()
    responded_by_name = serializers.SerializerMethodField()
    can_respond = serializers.SerializerMethodField()
    category_label = serializers.CharField(source="get_category_display", read_only=True)

    class Meta:
        model = SupportRequest
        fields = [
            "id", "category", "category_label", "subject", "message", "is_anonymous", "status",
            "response", "responded_by_name", "responded_at", "created_at",
            "mine", "requester_name", "can_respond",
        ]
        read_only_fields = ["id", "status", "response", "responded_at", "created_at"]

    def _user(self):
        return self.context["request"].user

    def get_mine(self, obj):
        return obj.submitted_by_id == self._user().id

    def get_requester_name(self, obj):
        if obj.submitted_by_id == self._user().id:
            return "You"
        if obj.is_anonymous:
            return "Anonymous"
        return obj.submitted_by.profile.full_name

    def get_responded_by_name(self, obj):
        return obj.responded_by.profile.full_name if obj.responded_by else None

    def get_can_respond(self, obj):
        from .views import can_handle
        return can_handle(self._user(), obj.category) and obj.status != SupportRequest.STATUS_RESOLVED


class SupportCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = SupportRequest
        fields = ["id", "category", "subject", "message", "is_anonymous"]
        read_only_fields = ["id"]

    def validate_subject(self, v):
        if len(v.strip()) < 4:
            raise serializers.ValidationError("Please add a short subject.")
        return v

    def validate_message(self, v):
        if len(v.strip()) < 10:
            raise serializers.ValidationError("Please describe your situation in a little more detail.")
        return v


class RespondSerializer(serializers.Serializer):
    response = serializers.CharField(min_length=2, max_length=2000)
    status = serializers.ChoiceField(choices=["in_progress", "resolved"], default="in_progress")


CATEGORY_LIST = [{"value": v, "label": l} for v, l in CATEGORY_CHOICES]
