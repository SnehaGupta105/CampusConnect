from django.contrib import admin
from .models import College, Department, Hostel, Room


@admin.register(College)
class CollegeAdmin(admin.ModelAdmin):
    list_display = ["name", "code", "city", "is_active", "created_at"]
    search_fields = ["name", "code"]
    list_filter = ["is_active", "state"]


@admin.register(Department)
class DepartmentAdmin(admin.ModelAdmin):
    list_display = ["name", "code", "college", "is_active"]
    list_filter = ["college", "is_active"]
    search_fields = ["name", "code"]


@admin.register(Hostel)
class HostelAdmin(admin.ModelAdmin):
    list_display = ["name", "college", "hostel_type", "is_active"]
    list_filter = ["college", "hostel_type", "is_active"]
    search_fields = ["name"]


@admin.register(Room)
class RoomAdmin(admin.ModelAdmin):
    list_display = ["room_number", "hostel", "capacity", "is_active"]
    list_filter = ["hostel", "is_active"]
    search_fields = ["room_number"]
