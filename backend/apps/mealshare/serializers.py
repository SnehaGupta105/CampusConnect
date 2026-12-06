from django.utils import timezone
from rest_framework import serializers
from .models import FoodShare, FoodRequest


class FoodShareSerializer(serializers.ModelSerializer):
    sharer_name = serializers.CharField(source="sharer.profile.full_name", read_only=True)
    sharer_email = serializers.EmailField(source="sharer.email", read_only=True)

    class Meta:
        model = FoodShare
        fields = [
            "id", "title", "description", "source", "food_type", "quantity_servings",
            "pickup_location", "consume_before", "status", "sharer_name", "sharer_email", "created_at",
        ]
        read_only_fields = ["id", "status", "created_at"]

    def validate_consume_before(self, value):
        if value <= timezone.now():
            raise serializers.ValidationError("Consume-before time must be in the future.")
        return value


class FoodRequestSerializer(serializers.ModelSerializer):
    requester_name = serializers.CharField(source="requester.profile.full_name", read_only=True)
    food_share_title = serializers.CharField(source="food_share.title", read_only=True)
    food_share_sharer_email = serializers.EmailField(source="food_share.sharer.email", read_only=True)

    class Meta:
        model = FoodRequest
        fields = [
            "id", "food_share", "food_share_title", "food_share_sharer_email",
            "requester_name", "message", "status", "created_at",
        ]
        read_only_fields = ["id", "status", "created_at"]


class FoodRequestCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = FoodRequest
        fields = ["id", "food_share", "message"]
        read_only_fields = ["id"]
