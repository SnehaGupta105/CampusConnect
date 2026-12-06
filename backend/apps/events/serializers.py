from django.utils import timezone
from rest_framework import serializers

from . import services
from .models import Event, EventRegistration, TYPE_CHOICES


class EventSerializer(serializers.ModelSerializer):
    type_label = serializers.CharField(source="get_type_display", read_only=True)
    organizer_name = serializers.SerializerMethodField()
    registered_count = serializers.SerializerMethodField()
    spots_left = serializers.SerializerMethodField()
    my_registration = serializers.SerializerMethodField()
    can_manage = serializers.SerializerMethodField()
    registration_open = serializers.SerializerMethodField()

    class Meta:
        model = Event
        fields = [
            "id", "title", "description", "type", "type_label", "club", "venue", "starts_at", "ends_at",
            "registration_required", "registration_deadline", "capacity", "status", "organizer_name",
            "registered_count", "spots_left", "my_registration", "can_manage", "registration_open", "created_at",
        ]

    def _my_regs(self):
        ctx = self.context
        if "_my_regs" not in ctx:
            ctx["_my_regs"] = dict(EventRegistration.objects.filter(user=ctx["request"].user).values_list("event_id", "status"))
        return ctx["_my_regs"]

    def get_organizer_name(self, obj):
        return getattr(getattr(obj.organizer, "profile", None), "full_name", None)

    def get_registered_count(self, obj):
        return services.registered_count(obj)

    def get_spots_left(self, obj):
        return services.spots_left(obj)

    def get_my_registration(self, obj):
        status = self._my_regs().get(obj.id)
        return None if status in (None, "cancelled") else status

    def get_can_manage(self, obj):
        return services.can_manage(self.context["request"].user, obj)

    def get_registration_open(self, obj):
        return services.registration_open(obj)


class EventCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Event
        fields = ["id", "title", "description", "type", "club", "venue", "starts_at", "ends_at",
                  "registration_required", "registration_deadline", "capacity"]
        read_only_fields = ["id"]

    def validate(self, a):
        if a["ends_at"] <= a["starts_at"]:
            raise serializers.ValidationError({"ends_at": "The event must end after it starts."})
        if a["starts_at"] <= timezone.now():
            raise serializers.ValidationError({"starts_at": "The start time must be in the future."})
        dl = a.get("registration_deadline")
        if dl and dl > a["starts_at"]:
            raise serializers.ValidationError({"registration_deadline": "The deadline can't be after the event starts."})
        if a.get("capacity") is not None and a["capacity"] < 1:
            raise serializers.ValidationError({"capacity": "Capacity must be at least 1 (or leave it blank for unlimited)."})
        return a


class RegistrantSerializer(serializers.ModelSerializer):
    name = serializers.CharField(source="user.profile.full_name", read_only=True)
    department = serializers.CharField(source="user.profile.department.name", read_only=True, default=None)

    class Meta:
        model = EventRegistration
        fields = ["id", "name", "department", "status", "joined_at"]
