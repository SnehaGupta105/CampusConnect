from django.contrib import admin
from .models import LostItem, FoundItem, LostFoundMatch, ClaimRequest


@admin.register(LostItem)
class LostItemAdmin(admin.ModelAdmin):
    list_display = ["item_name", "category", "status", "college", "reporter", "created_at"]
    list_filter = ["status", "category", "college"]
    search_fields = ["item_name", "description"]


@admin.register(FoundItem)
class FoundItemAdmin(admin.ModelAdmin):
    list_display = ["item_name", "category", "status", "college", "finder", "created_at"]
    list_filter = ["status", "category", "college"]
    search_fields = ["item_name", "description"]


@admin.register(LostFoundMatch)
class LostFoundMatchAdmin(admin.ModelAdmin):
    list_display = ["lost_item", "found_item", "score", "status", "created_at"]
    list_filter = ["status"]


@admin.register(ClaimRequest)
class ClaimRequestAdmin(admin.ModelAdmin):
    list_display = ["found_item", "claimant", "status", "reviewed_by", "created_at"]
    list_filter = ["status"]
