from rest_framework import serializers
from .models import Donation, DonationRequest


class DonationSerializer(serializers.ModelSerializer):
    donor_name = serializers.CharField(source="donor.profile.full_name", read_only=True)
    donor_email = serializers.EmailField(source="donor.email", read_only=True)

    class Meta:
        model = Donation
        fields = [
            "id", "title", "category", "description", "condition", "image", "quantity",
            "pickup_location", "status", "donor_name", "donor_email", "created_at",
        ]
        read_only_fields = ["id", "status", "created_at"]


class DonationRequestSerializer(serializers.ModelSerializer):
    requester_name = serializers.CharField(source="requester.profile.full_name", read_only=True)
    donation_title = serializers.CharField(source="donation.title", read_only=True)
    donation_donor_email = serializers.EmailField(source="donation.donor.email", read_only=True)

    class Meta:
        model = DonationRequest
        fields = [
            "id", "donation", "donation_title", "donation_donor_email", "requester_name",
            "message", "status", "created_at",
        ]
        read_only_fields = ["id", "status", "created_at"]


class DonationRequestCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = DonationRequest
        fields = ["id", "donation", "message"]
        read_only_fields = ["id"]
