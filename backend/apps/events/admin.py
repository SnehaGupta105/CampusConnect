from django.contrib import admin
from .models import Event, EventRegistration


@admin.register(Event)
class EventAdmin(admin.ModelAdmin):
    list_display = ["title", "type", "college", "starts_at", "status", "capacity"]
    list_filter = ["type", "college", "status"]
    search_fields = ["title", "venue", "club"]


@admin.register(EventRegistration)
class EventRegistrationAdmin(admin.ModelAdmin):
    list_display = ["event", "user", "status", "joined_at"]
    list_filter = ["status"]
