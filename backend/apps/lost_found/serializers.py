from rest_framework import serializers
from .models import LostItem, FoundItem, LostFoundMatch, ClaimRequest


class LostItemSerializer(serializers.ModelSerializer):
    reporter_name = serializers.CharField(source="reporter.profile.full_name", read_only=True)
    identifying_details = serializers.CharField(write_only=True, required=False, allow_blank=True)

    class Meta:
        model = LostItem
        fields = [
            "id", "item_name", "category", "description", "image", "location", "lost_at",
            "identifying_details", "status", "reporter_name", "created_at",
        ]
        read_only_fields = ["id", "status", "created_at"]


class FoundItemSerializer(serializers.ModelSerializer):
    finder_name = serializers.CharField(source="finder.profile.full_name", read_only=True)
    identifying_details = serializers.CharField(write_only=True, required=False, allow_blank=True)

    class Meta:
        model = FoundItem
        fields = [
            "id", "item_name", "category", "description", "image", "location", "found_at",
            "identifying_details", "holding_location", "status", "finder_name", "created_at",
        ]
        read_only_fields = ["id", "status", "created_at"]


class LostItemMiniSerializer(serializers.ModelSerializer):
    class Meta:
        model = LostItem
        fields = ["id", "item_name", "category", "location", "lost_at", "image", "status"]


class FoundItemMiniSerializer(serializers.ModelSerializer):
    class Meta:
        model = FoundItem
        fields = ["id", "item_name", "category", "location", "found_at", "image", "status"]


class LostFoundMatchSerializer(serializers.ModelSerializer):
    lost_item = LostItemMiniSerializer(read_only=True)
    found_item = FoundItemMiniSerializer(read_only=True)

    class Meta:
        model = LostFoundMatch
        fields = ["id", "lost_item", "found_item", "score", "breakdown", "status", "created_at"]


class ClaimRequestSerializer(serializers.ModelSerializer):
    claimant_name = serializers.CharField(source="claimant.profile.full_name", read_only=True)
    found_item_name = serializers.CharField(source="found_item.item_name", read_only=True)
    found_item_finder_email = serializers.EmailField(source="found_item.finder.email", read_only=True)

    class Meta:
        model = ClaimRequest
        fields = [
            "id", "found_item", "found_item_name", "found_item_finder_email", "lost_item", "claimant_name",
            "verification_answer", "status", "review_note", "created_at",
        ]
        read_only_fields = ["id", "status", "review_note", "created_at"]


class ClaimCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = ClaimRequest
        fields = ["id", "found_item", "lost_item", "verification_answer"]
        read_only_fields = ["id"]

    def validate_verification_answer(self, value):
        if len(value.strip()) < 10:
            raise serializers.ValidationError("Please provide enough detail to verify your ownership.")
        return value


class ClaimDecisionSerializer(serializers.Serializer):
    approve = serializers.BooleanField()
    note = serializers.CharField(required=False, allow_blank=True, max_length=255)
