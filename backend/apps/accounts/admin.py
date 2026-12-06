from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import User, Role, Profile, AuditLog


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    ordering = ["email"]
    list_display = ["email", "is_email_verified", "is_active", "is_staff", "date_joined"]
    search_fields = ["email", "username"]
    fieldsets = (
        (None, {"fields": ("email", "password")}),
        ("Personal info", {"fields": ("first_name", "last_name")}),
        ("Status", {"fields": ("is_email_verified", "is_active", "is_staff", "is_superuser", "groups", "user_permissions")}),
        ("Important dates", {"fields": ("last_login", "date_joined")}),
    )
    add_fieldsets = (
        (None, {"classes": ("wide",), "fields": ("email", "password1", "password2")}),
    )


@admin.register(Role)
class RoleAdmin(admin.ModelAdmin):
    list_display = ["name", "is_privileged", "description"]


@admin.register(Profile)
class ProfileAdmin(admin.ModelAdmin):
    list_display = ["full_name", "user", "role", "college", "verification_status", "is_hostel_resident"]
    list_filter = ["role", "college", "verification_status", "is_hostel_resident"]
    search_fields = ["full_name", "user__email", "id_number"]
    autocomplete_fields = ["user", "college", "department", "hostel", "room"]


@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    list_display = ["action", "actor", "target_description", "created_at"]
    list_filter = ["action"]
    readonly_fields = ["actor", "action", "target_description", "metadata", "created_at"]
