from rest_framework import serializers
from .models import BloodDonor, BloodRequest, BloodResponse


class BloodDonorSerializer(serializers.ModelSerializer):
    """The donor managing their OWN record — never used for public listing."""
    class Meta:
        model = BloodDonor
        fields = ["id", "blood_group", "is_available", "last_donated_at", "created_at"]
        read_only_fields = ["id", "last_donated_at", "created_at"]


class CompatibleDonorSerializer(serializers.ModelSerializer):
    """Public search result: name and blood group only. No phone, no email —
    contact only happens once a donor responds to a specific request."""
    donor_name = serializers.CharField(source="user.profile.full_name", read_only=True)

    class Meta:
        model = BloodDonor
        fields = ["id", "donor_name", "blood_group", "last_donated_at"]


class BloodRequestSerializer(serializers.ModelSerializer):
    requester_name = serializers.CharField(source="requester.profile.full_name", read_only=True)
    requester_email = serializers.EmailField(source="requester.email", read_only=True)
    response_count = serializers.IntegerField(source="responses.count", read_only=True)

    class Meta:
        model = BloodRequest
        fields = [
            "id", "blood_group_needed", "units_needed", "patient_name", "hospital",
            "urgency", "contact_note", "status", "requester_name", "requester_email",
            "response_count", "created_at",
        ]
        read_only_fields = ["id", "status", "created_at"]


class BloodResponseSerializer(serializers.ModelSerializer):
    """Only returned to the requester viewing responses on their own request
    (enforced in the view) — the one place donor contact details appear."""
    donor_name = serializers.CharField(source="donor.user.profile.full_name", read_only=True)
    donor_phone = serializers.CharField(source="donor.user.profile.phone", read_only=True)
    donor_blood_group = serializers.CharField(source="donor.blood_group", read_only=True)

    class Meta:
        model = BloodResponse
        fields = ["id", "donor_name", "donor_phone", "donor_blood_group", "status", "created_at"]
        read_only_fields = fields


class CloseRequestSerializer(serializers.Serializer):
    fulfilled = serializers.BooleanField()
