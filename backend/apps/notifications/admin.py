from django.contrib import admin
from .models import Notification, NotificationPreference


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ["title", "type", "priority", "user", "is_read", "created_at"]
    list_filter = ["type", "priority", "is_read"]
    search_fields = ["title", "user__email"]


admin.site.register(NotificationPreference)
