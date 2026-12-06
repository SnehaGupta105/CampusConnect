from rest_framework import serializers

from .models import HostelInfoItem, LeaveRequest, RoomRequest


class HostelInfoItemSerializer(serializers.ModelSerializer):
    hostel_name = serializers.CharField(source="hostel.name", read_only=True, default=None)

    class Meta:
        model = HostelInfoItem
        fields = ["id", "kind", "title", "content", "phone", "hostel", "hostel_name", "sort_order"]


class LeaveRequestSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source="user.profile.full_name", read_only=True)
    room_number = serializers.CharField(source="user.profile.room.room_number", read_only=True, default=None)
    hostel_name = serializers.CharField(source="hostel.name", read_only=True, default=None)
    type_label = serializers.CharField(source="get_leave_type_display", read_only=True)
    decided_by_name = serializers.CharField(source="decided_by.profile.full_name", read_only=True, default=None)
    mine = serializers.SerializerMethodField()

    class Meta:
        model = LeaveRequest
        fields = [
            "id", "leave_type", "type_label", "from_at", "to_at", "destination", "reason", "status",
            "decision_note", "decided_by_name", "decided_at", "created_at",
            "student_name", "room_number", "hostel_name", "mine",
        ]
        read_only_fields = ["id", "status", "decision_note", "decided_at", "created_at"]

    def get_mine(self, obj):
        return obj.user_id == self.context["request"].user.id


class LeaveCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = LeaveRequest
        fields = ["leave_type", "from_at", "to_at", "destination", "reason"]


class DecisionSerializer(serializers.Serializer):
    approve = serializers.BooleanField()
    note = serializers.CharField(required=False, allow_blank=True, max_length=300)


class RoomRequestSerializer(serializers.ModelSerializer):
    student_name = serializers.CharField(source="user.profile.full_name", read_only=True)
    room_number = serializers.CharField(source="user.profile.room.room_number", read_only=True, default=None)
    hostel_name = serializers.CharField(source="hostel.name", read_only=True, default=None)
    type_label = serializers.CharField(source="get_request_type_display", read_only=True)
    mine = serializers.SerializerMethodField()

    class Meta:
        model = RoomRequest
        fields = ["id", "request_type", "type_label", "description", "status", "response", "handled_at", "created_at",
                  "student_name", "room_number", "hostel_name", "mine"]
        read_only_fields = ["id", "status", "response", "handled_at", "created_at"]

    def get_mine(self, obj):
        return obj.user_id == self.context["request"].user.id


class RoomRequestCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = RoomRequest
        fields = ["request_type", "description"]

    def validate_description(self, v):
        if len(v.strip()) < 10:
            raise serializers.ValidationError("Please describe what you need in a little more detail.")
        return v


class RoomDecisionSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=["approved", "rejected", "completed"])
    response = serializers.CharField(required=False, allow_blank=True, max_length=300)
