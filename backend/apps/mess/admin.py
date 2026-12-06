from django.contrib import admin
from .models import FoodWasteLog, MessFeedback, MessMenuItem, MessTiming


@admin.register(MessMenuItem)
class MessMenuItemAdmin(admin.ModelAdmin):
    list_display = ["college", "hostel", "weekday", "meal"]
    list_filter = ["college", "meal"]


@admin.register(MessTiming)
class MessTimingAdmin(admin.ModelAdmin):
    list_display = ["college", "hostel", "meal", "start_time", "end_time"]


@admin.register(MessFeedback)
class MessFeedbackAdmin(admin.ModelAdmin):
    list_display = ["kind", "meal", "rating", "category", "status", "college", "date"]
    list_filter = ["kind", "status", "college"]


@admin.register(FoodWasteLog)
class FoodWasteLogAdmin(admin.ModelAdmin):
    list_display = ["date", "meal", "prepared_servings", "leftover_servings", "shared_servings", "college"]
    list_filter = ["college", "meal"]
