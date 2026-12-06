from django.contrib import admin
from .models import Donation, DonationRequest


@admin.register(Donation)
class DonationAdmin(admin.ModelAdmin):
    list_display = ["title", "category", "status", "college", "donor", "created_at"]
    list_filter = ["status", "category", "college"]
    search_fields = ["title", "description"]


@admin.register(DonationRequest)
class DonationRequestAdmin(admin.ModelAdmin):
    list_display = ["donation", "requester", "status", "created_at"]
    list_filter = ["status"]
