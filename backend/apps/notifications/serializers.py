from rest_framework import serializers

from .models import Notification, NotificationPreference, TYPES


class NotificationSerializer(serializers.ModelSerializer):
    type_label = serializers.SerializerMethodField()
    category = serializers.CharField(read_only=True)

    class Meta:
        model = Notification
        fields = ["id", "type", "type_label", "category", "title", "body", "link", "priority", "is_read", "created_at"]

    def get_type_label(self, obj):
        return TYPES.get(obj.type, (obj.type, ""))[0]


class PreferenceSerializer(serializers.ModelSerializer):
    class Meta:
        model = NotificationPreference
        fields = ["in_app_service", "in_app_campus", "email_service", "email_campus"]
