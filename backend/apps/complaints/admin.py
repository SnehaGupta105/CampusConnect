from django.contrib import admin
from .models import Complaint, ComplaintUpdate


class ComplaintUpdateInline(admin.TabularInline):
    model = ComplaintUpdate
    extra = 0
    readonly_fields = ["actor", "old_status", "new_status", "note", "created_at"]


@admin.register(Complaint)
class ComplaintAdmin(admin.ModelAdmin):
    list_display = ["title", "category", "status", "priority", "college", "reporter", "assigned_to", "created_at"]
    list_filter = ["status", "category", "priority", "college"]
    search_fields = ["title", "description", "reporter__email"]
    inlines = [ComplaintUpdateInline]
