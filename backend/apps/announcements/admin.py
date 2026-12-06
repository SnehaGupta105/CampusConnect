from django.contrib import admin
from .models import Announcement


@admin.register(Announcement)
class AnnouncementAdmin(admin.ModelAdmin):
    list_display = ["title", "type", "college", "author", "is_pinned", "is_active", "created_at"]
    list_filter = ["type", "college", "is_active", "is_pinned"]
    search_fields = ["title", "body"]
    filter_horizontal = ["target_departments", "target_roles", "target_hostels"]
