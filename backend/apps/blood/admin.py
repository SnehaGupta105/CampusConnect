from django.contrib import admin
from .models import BloodDonor, BloodRequest, BloodResponse


@admin.register(BloodDonor)
class BloodDonorAdmin(admin.ModelAdmin):
    list_display = ["user", "blood_group", "is_available", "college", "last_donated_at"]
    list_filter = ["blood_group", "is_available", "college"]


@admin.register(BloodRequest)
class BloodRequestAdmin(admin.ModelAdmin):
    list_display = ["blood_group_needed", "units_needed", "urgency", "status", "college", "requester", "created_at"]
    list_filter = ["status", "urgency", "blood_group_needed", "college"]


@admin.register(BloodResponse)
class BloodResponseAdmin(admin.ModelAdmin):
    list_display = ["request", "donor", "status", "created_at"]
    list_filter = ["status"]
