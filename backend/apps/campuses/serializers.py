from rest_framework import serializers
from .models import College, Department, Hostel, Room


class CollegeSerializer(serializers.ModelSerializer):
    class Meta:
        model = College
        fields = ["id", "name", "code", "city", "state", "logo", "is_active"]


class DepartmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Department
        fields = ["id", "college", "name", "code", "is_active"]


class HostelSerializer(serializers.ModelSerializer):
    class Meta:
        model = Hostel
        fields = ["id", "college", "name", "hostel_type", "warden_name", "warden_contact", "is_active"]


class RoomSerializer(serializers.ModelSerializer):
    class Meta:
        model = Room
        fields = ["id", "hostel", "room_number", "floor", "capacity", "is_active"]
