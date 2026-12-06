from django.contrib import admin
from .models import FoodShare, FoodRequest


@admin.register(FoodShare)
class FoodShareAdmin(admin.ModelAdmin):
    list_display = ["title", "food_type", "status", "college", "sharer", "consume_before", "created_at"]
    list_filter = ["status", "food_type", "college"]
    search_fields = ["title", "description"]


@admin.register(FoodRequest)
class FoodRequestAdmin(admin.ModelAdmin):
    list_display = ["food_share", "requester", "status", "created_at"]
    list_filter = ["status"]
