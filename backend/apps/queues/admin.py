from django.contrib import admin
from .models import QueueService, QueueToken


@admin.register(QueueService)
class QueueServiceAdmin(admin.ModelAdmin):
    list_display = ["name", "college", "prefix", "staff_role", "status", "is_active"]
    list_filter = ["college", "status", "is_active"]
    search_fields = ["name"]


@admin.register(QueueToken)
class QueueTokenAdmin(admin.ModelAdmin):
    list_display = ["label", "service", "user", "queue_date", "status", "created_at"]
    list_filter = ["status", "service", "queue_date"]
    readonly_fields = ["created_at", "called_at", "finished_at"]
