import csv
from datetime import datetime, time

from django.db.models import Q
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import generics, permissions, status, views, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken

from apps.accounts.models import AuditLog, Profile, User
from apps.accounts.permissions import IsAccountActive
from apps.accounts.services import log_action
from apps.campuses.models import Department, Hostel, Room
from apps.queues.models import QueueService
from . import dashboard, metrics
from .permissions import IsCollegeAdmin
from .serializers import (
    AdminUserSerializer, AuditLogSerializer, CollegeSerializer, DepartmentManageSerializer,
    HostelManageSerializer, QueueManageSerializer, RoomsBulkSerializer,
)

ADMIN = [permissions.IsAuthenticated, IsCollegeAdmin]


def _college(request):
    return request.user.profile.college


# ------------------------------------------------------------------ overview + dashboard
class OverviewView(views.APIView):
    permission_classes = ADMIN

    def get(self, request):
        try:
            days = min(180, max(7, int(request.query_params.get("days", 30))))
        except ValueError:
            raise ValidationError({"days": "Must be a number."})
        return Response(metrics.overview(_college(request), days))


class MyDashboardView(views.APIView):
    """GET /api/analytics/dashboard/ — real activity, role stats and suggestions for the signed-in user."""
    permission_classes = [permissions.IsAuthenticated, IsAccountActive]

    def get(self, request):
        return Response(dashboard.summary(request.user))


# ------------------------------------------------------------------ users
class AdminUserListView(generics.ListAPIView):
    serializer_class = AdminUserSerializer
    permission_classes = ADMIN
    search_fields = ["full_name", "user__email", "id_number"]
    filterset_fields = []

    def get_queryset(self):
        p = self.request.query_params
        qs = Profile.objects.filter(college=_college(self.request)).select_related("user", "role", "department", "hostel").order_by("-created_at")
        if p.get("role"):
            qs = qs.filter(role__name=p["role"])
        if p.get("status"):
            qs = qs.filter(verification_status=p["status"])
        if p.get("active") in ("1", "true"):
            qs = qs.filter(user__is_active=True)
        elif p.get("active") in ("0", "false"):
            qs = qs.filter(user__is_active=False)
        return qs


class UserActiveToggleView(views.APIView):
    """POST /api/analytics/users/<user_id>/deactivate|reactivate/ — admins only, own college only."""
    permission_classes = ADMIN
    activate = False

    def post(self, request, user_id):
        target = User.objects.filter(pk=user_id, profile__college=_college(request)).select_related("profile__role").first()
        if target is None:
            return Response({"detail": "User not found."}, status=status.HTTP_404_NOT_FOUND)
        if target.id == request.user.id:
            raise ValidationError("You can't change your own account's status.")
        if target.is_superuser:
            raise ValidationError("Platform superusers can only be managed from the Django admin.")
        if target.is_active == self.activate:
            raise ValidationError("This account is already " + ("active." if self.activate else "deactivated."))
        if not self.activate and target.profile.role.name == "admin":
            others = User.objects.filter(is_active=True, profile__college=_college(request), profile__role__name="admin").exclude(pk=target.pk).exists()
            if not others:
                raise ValidationError("You can't deactivate the last active administrator of this college.")
        target.is_active = self.activate
        target.save(update_fields=["is_active"])
        if not self.activate:  # sign them out everywhere: refresh tokens can no longer be used
            for t in OutstandingToken.objects.filter(user=target):
                BlacklistedToken.objects.get_or_create(token=t)
        log_action(request.user, "user_reactivated" if self.activate else "user_deactivated", target.email,
                   {"role": target.profile.role.name, "reason": (request.data.get("reason") or "")[:200]})
        return Response({"user_id": target.id, "is_active": target.is_active})


# ------------------------------------------------------------------ audit log
class AuditLogListView(generics.ListAPIView):
    serializer_class = AuditLogSerializer
    permission_classes = ADMIN

    def get_queryset(self):
        p = self.request.query_params
        qs = AuditLog.objects.filter(actor__profile__college=_college(self.request)).select_related("actor__profile")
        if p.get("action"):
            qs = qs.filter(action__icontains=p["action"])
        if p.get("q"):
            qs = qs.filter(Q(actor__email__icontains=p["q"]) | Q(actor__profile__full_name__icontains=p["q"]) | Q(target_description__icontains=p["q"]))
        for key, op in (("from", "gte"), ("to", "lte")):
            if p.get(key):
                try:
                    d = datetime.strptime(p[key], "%Y-%m-%d").date()
                except ValueError:
                    raise ValidationError({key: "Use YYYY-MM-DD."})
                dt = timezone.make_aware(datetime.combine(d, time.min if op == "gte" else time.max))
                qs = qs.filter(**{f"created_at__{op}": dt})
        return qs


# ------------------------------------------------------------------ CSV reports
MAX_ROWS = 50000


def _safe(v):
    """Neutralise spreadsheet formula injection: a cell starting with = + - @ (or tab/CR) would run as a formula in Excel."""
    if v is None:
        return ""
    if isinstance(v, datetime):
        v = timezone.localtime(v).strftime("%Y-%m-%d %H:%M")
    v = str(v)
    return "'" + v if v[:1] in ("=", "+", "-", "@", "\t", "\r") else v


def _report_rows(kind, college, start, end):
    from apps.complaints.models import Complaint
    from apps.donations.models import Donation
    from apps.lost_found.models import FoundItem, LostItem
    from apps.mess.models import FoodWasteLog
    from apps.queues.models import QueueToken

    def rng(qs, field="created_at"):
        if start:
            qs = qs.filter(**{f"{field}__gte": start})
        if end:
            qs = qs.filter(**{f"{field}__lte": end})
        return qs[:MAX_ROWS]

    if kind == "complaints":
        header = ["ID", "Created", "Category", "Priority", "Status", "Title", "Description", "Location", "Building", "Room", "Reporter", "Assigned to", "Resolved at"]
        rows = ([c.id, c.created_at, c.category, c.priority, c.status, c.title, c.description, c.location, c.building, c.room,
                 getattr(c.reporter.profile, "full_name", ""), getattr(getattr(c.assigned_to, "profile", None), "full_name", ""), c.resolved_at]
                for c in rng(Complaint.objects.filter(college=college).select_related("reporter__profile", "assigned_to__profile")))
    elif kind == "users":
        header = ["Name", "Email", "Role", "Department", "ID number", "Verification", "Active", "Hostel resident", "Joined", "Last login"]
        rows = ([p.full_name, p.user.email, p.role.name, getattr(p.department, "name", ""), p.id_number, p.verification_status, p.user.is_active,
                 p.is_hostel_resident, p.user.date_joined, p.user.last_login]
                for p in Profile.objects.filter(college=college).select_related("user", "role", "department").order_by("created_at")[:MAX_ROWS])
    elif kind == "donations":
        header = ["ID", "Listed", "Title", "Category", "Condition", "Quantity", "Status", "Donor", "Collected at"]
        rows = ([d.id, d.created_at, d.title, d.category, d.condition, d.quantity, d.status, getattr(d.donor.profile, "full_name", ""), d.collected_at]
                for d in rng(Donation.objects.filter(college=college).select_related("donor__profile")))
    elif kind == "food_waste":
        header = ["Date", "Meal", "Hostel", "Prepared", "Left over", "Shared to MealShare", "Wasted"]
        qs = FoodWasteLog.objects.filter(college=college).select_related("hostel")
        if start:
            qs = qs.filter(date__gte=timezone.localtime(start).date())
        if end:
            qs = qs.filter(date__lte=timezone.localtime(end).date())
        rows = ([l.date, l.meal, getattr(l.hostel, "name", "All hostels"), l.prepared_servings, l.leftover_servings, l.shared_servings, l.wasted_servings] for l in qs[:MAX_ROWS])
    elif kind == "queue_tokens":
        header = ["Date", "Office", "Token", "Status", "Joined", "Called", "Wait (min)", "Rating"]
        rows = ([t.queue_date, t.service.name, t.label, t.status, t.created_at, t.called_at,
                 round((t.called_at - t.created_at).total_seconds() / 60, 1) if t.called_at else "", t.feedback_rating or ""]
                for t in rng(QueueToken.objects.filter(service__college=college).select_related("service")))
    elif kind == "lost_found":
        header = ["Type", "ID", "Reported", "Item", "Category", "Location", "Status"]
        lost = rng(LostItem.objects.filter(college=college))
        found = rng(FoundItem.objects.filter(college=college))
        rows = ([k, i.id, i.created_at, i.item_name, i.category, i.location, i.status] for k, group in (("lost", lost), ("found", found)) for i in group)
    else:
        raise ValidationError({"kind": "Unknown report."})
    return header, rows


class ReportView(views.APIView):
    """GET /api/analytics/reports/<kind>/?from=YYYY-MM-DD&to=YYYY-MM-DD — CSV download, audit-logged."""
    permission_classes = ADMIN

    def get(self, request, kind):
        def parse(key, hi):
            raw = request.query_params.get(key)
            if not raw:
                return None
            try:
                d = datetime.strptime(raw, "%Y-%m-%d").date()
            except ValueError:
                raise ValidationError({key: "Use YYYY-MM-DD."})
            return timezone.make_aware(datetime.combine(d, time.max if hi else time.min))
        start, end = parse("from", False), parse("to", True)
        header, rows = _report_rows(kind, _college(request), start, end)
        resp = HttpResponse(content_type="text/csv; charset=utf-8")
        resp["Content-Disposition"] = f'attachment; filename="campusconnect-{kind}-{timezone.localdate()}.csv"'
        resp.write("\ufeff")  # BOM so Excel opens UTF-8 correctly
        w = csv.writer(resp)
        w.writerow(header)
        n = 0
        for row in rows:
            w.writerow([_safe(c) for c in row])
            n += 1
        log_action(request.user, "report_exported", kind, {"rows": n, "from": request.query_params.get("from"), "to": request.query_params.get("to")})
        return resp


# ------------------------------------------------------------------ manage college data
class _Audited(viewsets.ModelViewSet):
    permission_classes = ADMIN
    noun = ""
    pagination_class = None

    def perform_create(self, serializer):
        obj = serializer.save(college=_college(self.request))
        log_action(self.request.user, f"{self.noun}_created", str(obj), {"id": obj.id})

    def perform_update(self, serializer):
        obj = serializer.save()
        log_action(self.request.user, f"{self.noun}_updated", str(obj), {"id": obj.id, "fields": sorted(serializer.validated_data.keys())})

    def blocked_reason(self, obj):
        return None

    def perform_destroy(self, instance):
        reason = self.blocked_reason(instance)
        if reason:
            raise ValidationError(reason)
        name = str(instance)
        instance.delete()
        log_action(self.request.user, f"{self.noun}_deleted", name)


class DepartmentManageViewSet(_Audited):
    serializer_class = DepartmentManageSerializer
    noun = "department"

    def get_queryset(self):
        return Department.objects.filter(college=_college(self.request)).order_by("name")

    def blocked_reason(self, obj):
        return "People are assigned to this department — deactivate it instead of deleting." if obj.profiles.exists() else None


class HostelManageViewSet(_Audited):
    serializer_class = HostelManageSerializer
    noun = "hostel"

    def get_queryset(self):
        return Hostel.objects.filter(college=_college(self.request)).order_by("name")

    def blocked_reason(self, obj):
        return "Residents live in this hostel — deactivate it instead of deleting." if obj.residents.exists() else None

    @action(detail=True, methods=["get", "post"])
    def rooms(self, request, pk=None):
        hostel = self.get_object()
        if request.method == "GET":
            return Response([{"id": r.id, "room_number": r.room_number, "is_active": r.is_active} for r in hostel.rooms.all()])
        s = RoomsBulkSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        wanted = {r.strip() for r in s.validated_data["rooms"] if r.strip()}
        existing = set(hostel.rooms.filter(room_number__in=wanted).values_list("room_number", flat=True))
        Room.objects.bulk_create([Room(hostel=hostel, room_number=n) for n in sorted(wanted - existing)])
        log_action(request.user, "rooms_added", hostel.name, {"added": len(wanted - existing), "skipped_existing": len(existing)})
        return Response({"added": len(wanted - existing), "skipped_existing": len(existing), "total": hostel.rooms.count()}, status=201)


class QueueManageViewSet(_Audited):
    serializer_class = QueueManageSerializer
    noun = "queue"

    def get_queryset(self):
        return QueueService.objects.filter(college=_college(self.request)).order_by("name")

    def blocked_reason(self, obj):
        return "This queue has history — deactivate it instead of deleting." if obj.tokens.exists() else None


class CollegeView(views.APIView):
    permission_classes = ADMIN

    def get(self, request):
        return Response(CollegeSerializer(_college(request)).data)

    def patch(self, request):
        s = CollegeSerializer(_college(request), data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        s.save()
        log_action(request.user, "college_updated", _college(request).name, {"fields": sorted(s.validated_data.keys())})
        return Response(s.data)
