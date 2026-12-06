from django.contrib import admin
from .models import DirectoryEntry, FAQ, SupportRequest


@admin.register(DirectoryEntry)
class DirectoryEntryAdmin(admin.ModelAdmin):
    list_display = ["name", "college", "category", "phone", "is_active"]
    list_filter = ["college", "category", "is_active"]
    search_fields = ["name", "description"]


@admin.register(FAQ)
class FAQAdmin(admin.ModelAdmin):
    list_display = ["question", "college", "category", "is_active"]
    list_filter = ["college", "category", "is_active"]
    search_fields = ["question", "answer"]


@admin.register(SupportRequest)
class SupportRequestAdmin(admin.ModelAdmin):
    # Deliberately NOT exposing submitted_by on anonymous requests in the list view.
    list_display = ["subject", "college", "category", "status", "is_anonymous", "created_at"]
    list_filter = ["college", "category", "status", "is_anonymous"]
    search_fields = ["subject"]
    readonly_fields = ["created_at", "updated_at", "responded_at"]
