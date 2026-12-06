from django.contrib import admin
from .models import HostelInfoItem, LeaveRequest, RoomRequest


@admin.register(HostelInfoItem)
class HostelInfoItemAdmin(admin.ModelAdmin):
    list_display = ["title", "kind", "college", "hostel", "sort_order"]
    list_filter = ["kind", "college"]


@admin.register(LeaveRequest)
class LeaveRequestAdmin(admin.ModelAdmin):
    list_display = ["user", "leave_type", "from_at", "to_at", "status", "college"]
    list_filter = ["status", "leave_type", "college"]


@admin.register(RoomRequest)
class RoomRequestAdmin(admin.ModelAdmin):
    list_display = ["user", "request_type", "status", "college", "created_at"]
    list_filter = ["status", "request_type", "college"]
