from rest_framework import serializers

from apps.campuses.models import Hostel
from .models import MEALS, FoodWasteLog, MessFeedback


class MenuRowSerializer(serializers.Serializer):
    weekday = serializers.IntegerField(min_value=0, max_value=6)
    meal = serializers.ChoiceField(choices=MEALS)
    items = serializers.CharField(allow_blank=True, max_length=1000)


class TimingRowSerializer(serializers.Serializer):
    meal = serializers.ChoiceField(choices=MEALS)
    start_time = serializers.TimeField()
    end_time = serializers.TimeField()


class MenuEditorSerializer(serializers.Serializer):
    hostel = serializers.PrimaryKeyRelatedField(queryset=Hostel.objects.all(), allow_null=True, required=False)
    menu = MenuRowSerializer(many=True, required=False)
    timings = TimingRowSerializer(many=True, required=False)


class FeedbackSerializer(serializers.ModelSerializer):
    student_name = serializers.SerializerMethodField()
    hostel_name = serializers.CharField(source="hostel.name", read_only=True, default=None)
    responded_by_name = serializers.CharField(source="responded_by.profile.full_name", read_only=True, default=None)
    mine = serializers.SerializerMethodField()

    class Meta:
        model = MessFeedback
        fields = ["id", "kind", "meal", "date", "rating", "category", "comment", "status", "response",
                  "responded_by_name", "responded_at", "created_at", "student_name", "hostel_name", "mine"]

    def get_mine(self, obj):
        return obj.user_id == self.context["request"].user.id

    def get_student_name(self, obj):
        return "You" if self.get_mine(obj) else obj.user.profile.full_name


class FeedbackCreateSerializer(serializers.Serializer):
    kind = serializers.ChoiceField(choices=["feedback", "complaint"])
    meal = serializers.ChoiceField(choices=MEALS, required=False, allow_blank=True)
    date = serializers.DateField(required=False)
    rating = serializers.IntegerField(required=False, min_value=1, max_value=5)
    category = serializers.ChoiceField(choices=["quality", "hygiene", "quantity", "other"], required=False, allow_blank=True)
    comment = serializers.CharField(required=False, allow_blank=True, max_length=1000)


class FeedbackResponseSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=["acknowledged", "resolved"])
    response = serializers.CharField(max_length=500)


class ShareSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=150)
    description = serializers.CharField(required=False, allow_blank=True)
    food_type = serializers.ChoiceField(choices=["veg", "non_veg"])
    quantity_servings = serializers.IntegerField(min_value=1)
    pickup_location = serializers.CharField(max_length=255)
    consume_before = serializers.DateTimeField()


class WasteLogCreateSerializer(serializers.Serializer):
    hostel = serializers.PrimaryKeyRelatedField(queryset=Hostel.objects.all(), allow_null=True, required=False)
    date = serializers.DateField()
    meal = serializers.ChoiceField(choices=MEALS)
    prepared_servings = serializers.IntegerField(min_value=1)
    leftover_servings = serializers.IntegerField(min_value=0)
    note = serializers.CharField(required=False, allow_blank=True, max_length=200)
    share = ShareSerializer(required=False, allow_null=True)


class WasteLogSerializer(serializers.ModelSerializer):
    wasted_servings = serializers.IntegerField(read_only=True)
    hostel_name = serializers.CharField(source="hostel.name", read_only=True, default=None)

    class Meta:
        model = FoodWasteLog
        fields = ["id", "date", "meal", "hostel_name", "prepared_servings", "leftover_servings", "shared_servings",
                  "wasted_servings", "food_share", "note"]
