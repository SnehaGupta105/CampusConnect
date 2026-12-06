from rest_framework import serializers

from . import services
from .models import QueueService, QueueToken


class QueueTokenSerializer(serializers.ModelSerializer):
    """Owner-facing view of a token, including live position data."""
    label = serializers.CharField(read_only=True)
    service_name = serializers.CharField(source="service.name", read_only=True)
    service_prefix = serializers.CharField(source="service.prefix", read_only=True)
    people_ahead = serializers.SerializerMethodField()
    estimated_wait_minutes = serializers.SerializerMethodField()
    turn_soon = serializers.SerializerMethodField()
    now_serving = serializers.SerializerMethodField()

    class Meta:
        model = QueueToken
        fields = [
            "id", "service", "service_name", "service_prefix", "label", "number", "status", "purpose",
            "queue_date", "created_at", "called_at", "finished_at",
            "people_ahead", "estimated_wait_minutes", "turn_soon", "now_serving",
            "feedback_rating", "feedback_comment",
        ]

    def get_people_ahead(self, obj):
        return services.people_ahead(obj)

    def get_estimated_wait_minutes(self, obj):
        return services.estimated_wait_minutes(obj)

    def get_turn_soon(self, obj):
        return obj.status == QueueToken.STATUS_WAITING and services.people_ahead(obj) <= services.TURN_SOON_THRESHOLD

    def get_now_serving(self, obj):
        serving = QueueToken.objects.filter(
            service=obj.service, queue_date=services.today(), status=QueueToken.STATUS_SERVING
        ).first()
        return serving.label if serving else None


class StaffTokenSerializer(serializers.ModelSerializer):
    """What an operator sees on the queue board."""
    label = serializers.CharField(read_only=True)
    user_name = serializers.CharField(source="user.profile.full_name", read_only=True)
    waited_minutes = serializers.SerializerMethodField()

    class Meta:
        model = QueueToken
        fields = ["id", "label", "number", "status", "user_name", "purpose", "created_at", "called_at", "waited_minutes"]

    def get_waited_minutes(self, obj):
        from django.utils import timezone
        end = obj.called_at or timezone.now()
        return int((end - obj.created_at).total_seconds() // 60)


class QueueServiceSerializer(serializers.ModelSerializer):
    now_serving = serializers.SerializerMethodField()
    waiting_count = serializers.SerializerMethodField()
    avg_service_minutes = serializers.SerializerMethodField()
    estimated_wait_minutes = serializers.SerializerMethodField()
    can_operate = serializers.SerializerMethodField()
    my_token = serializers.SerializerMethodField()

    class Meta:
        model = QueueService
        fields = [
            "id", "name", "prefix", "description", "location", "status",
            "now_serving", "waiting_count", "avg_service_minutes", "estimated_wait_minutes",
            "can_operate", "my_token",
        ]

    def _snap(self, obj):
        cache = self.context.setdefault("_snap_cache", {})
        if obj.pk not in cache:
            cache[obj.pk] = services.snapshot(obj)
        return cache[obj.pk]

    def get_now_serving(self, obj):
        return self._snap(obj)["now_serving"]

    def get_waiting_count(self, obj):
        return self._snap(obj)["waiting_count"]

    def get_avg_service_minutes(self, obj):
        return self._snap(obj)["avg_service_minutes"]

    def get_estimated_wait_minutes(self, obj):
        return self._snap(obj)["estimated_wait_minutes"]

    def get_can_operate(self, obj):
        return services.can_operate(self.context["request"].user, obj)

    def get_my_token(self, obj):
        token = QueueToken.objects.filter(
            service=obj, user=self.context["request"].user, status__in=QueueToken.ACTIVE_STATUSES
        ).select_related("service").first()
        return QueueTokenSerializer(token).data if token else None


class JoinSerializer(serializers.Serializer):
    purpose = serializers.CharField(required=False, allow_blank=True, max_length=150)


class FeedbackSerializer(serializers.Serializer):
    rating = serializers.IntegerField(min_value=1, max_value=5)
    comment = serializers.CharField(required=False, allow_blank=True, max_length=300)
