from django.core.exceptions import PermissionDenied as DjangoPermissionDenied, ValidationError as DjangoValidationError
from django.db.models import Q
from rest_framework import mixins, permissions, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied as DRFPermissionDenied, ValidationError as DRFValidationError
from rest_framework.response import Response

from apps.accounts.permissions import IsAccountActive
from . import services
from apps.accounts.services import log_action
from apps.notifications.services import notify_many

NOTIFICATION_FOR_TYPE = {"emergency": ("emergency", "urgent"), "hostel": ("hostel_notice", "normal"), "mess": ("mess_update", "normal")}


def _broadcast(ann, targets, roles, author):
    """Push the announcement to everyone it targets (same audience the 'reaches N people' preview showed)."""
    ntype, priority = NOTIFICATION_FOR_TYPE.get(ann.type, ("announcement", "normal"))
    if ann.is_pinned and priority == "normal":
        priority = "high"
    people = services.audience_profiles(ann.college, targets["departments"], roles, targets["scope"], targets["hostels"]).exclude(user=author)
    notify_many([p.user_id for p in people], ntype, f"{ann.get_type_display()}: {ann.title}", ann.body[:200],
                f"/announcements?type={ann.type}", priority, dedupe_prefix=f"ann:{ann.id}")
from .models import Announcement, AnnouncementRead, TYPE_CHOICES
from .serializers import AnnouncementCreateSerializer, AnnouncementSerializer, AudienceSerializer


def _translate(fn, *a, **kw):
    try:
        return fn(*a, **kw)
    except DjangoPermissionDenied as e:
        raise DRFPermissionDenied(str(e))
    except DjangoValidationError as e:
        raise DRFValidationError(e.messages[0] if getattr(e, "messages", None) else str(e))


class AnnouncementViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.CreateModelMixin, viewsets.GenericViewSet):
    permission_classes = [permissions.IsAuthenticated, IsAccountActive]
    filterset_fields = ["type"]
    search_fields = ["title", "body"]

    def get_serializer_class(self):
        return AnnouncementCreateSerializer if self.action == "create" else AnnouncementSerializer

    def get_serializer_context(self):
        return {**super().get_serializer_context(), "request": self.request}

    def get_queryset(self):
        qs = services.visible_to(self.request.user).select_related("author__profile__role").prefetch_related(
            "target_departments", "target_roles", "target_hostels"
        )
        if self.request.query_params.get("unread") in ("1", "true"):
            qs = qs.exclude(pk__in=AnnouncementRead.objects.filter(user=self.request.user).values("announcement_id"))
        return qs

    def create(self, request, *args, **kwargs):
        s = AnnouncementCreateSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = s.validated_data
        t = _translate(services.validate_and_normalise, request.user, d)
        ann = Announcement.objects.create(
            college=request.user.profile.college, author=request.user, title=d["title"].strip(), body=d["body"],
            type=d["type"], hostel_scope=t["scope"], is_pinned=d.get("is_pinned", False), expires_at=d.get("expires_at"),
        )
        ann.target_departments.set(t["departments"])
        ann.target_hostels.set(t["hostels"])
        ann.target_roles.set(d.get("target_roles", []))
        _broadcast(ann, t, d.get("target_roles", []), request.user)
        return Response(AnnouncementSerializer(ann, context=self.get_serializer_context()).data, status=201)

    @action(detail=True, methods=["post"])
    def read(self, request, pk=None):
        services.mark_read(self.get_object(), request.user)
        return Response({"is_read": True})

    @action(detail=False, methods=["post"], url_path="read-all")
    def read_all(self, request):
        for a in services.visible_to(request.user).exclude(pk__in=AnnouncementRead.objects.filter(user=request.user).values("announcement_id")):
            AnnouncementRead.objects.get_or_create(announcement=a, user=request.user)
        return Response({"unread": 0})

    @action(detail=True, methods=["post"])
    def deactivate(self, request, pk=None):
        ann = self.get_object()
        if not services.can_manage(request.user, ann):
            raise DRFPermissionDenied("Only the author or an administrator can remove this announcement.")
        ann.is_active = False
        ann.save(update_fields=["is_active"])
        log_action(request.user, "announcement_removed", ann.title, {"id": ann.id, "type": ann.type})
        return Response({"is_active": False})

    @action(detail=False, methods=["get"], url_path="unread-count")
    def unread_count(self, request):
        n = services.visible_to(request.user).exclude(pk__in=AnnouncementRead.objects.filter(user=request.user).values("announcement_id")).count()
        return Response({"unread": n})

    @action(detail=False, methods=["get"])
    def banner(self, request):
        """Unread, live emergency announcements — shown as a banner on every page."""
        qs = self.get_queryset().filter(type="emergency").exclude(
            pk__in=AnnouncementRead.objects.filter(user=request.user).values("announcement_id"))[:3]
        return Response(AnnouncementSerializer(qs, many=True, context=self.get_serializer_context()).data)

    @action(detail=False, methods=["get"])
    def mine(self, request):
        """Announcements I authored (admins: everything in the college), including inactive ones."""
        qs = Announcement.objects.filter(college=request.user.profile.college)
        if not services.is_admin(request.user):
            qs = qs.filter(author=request.user)
        qs = qs.select_related("author__profile__role").prefetch_related("target_departments", "target_roles", "target_hostels")
        return Response(AnnouncementSerializer(qs[:100], many=True, context=self.get_serializer_context()).data)

    @action(detail=False, methods=["get"], url_path="post-types")
    def post_types(self, request):
        labels = dict(TYPE_CHOICES)
        return Response([{"value": t, "label": labels[t]} for t in services.postable_types(request.user)])

    @action(detail=False, methods=["post"])
    def audience(self, request):
        """Preview how many people a draft would reach before posting."""
        s = AudienceSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = s.validated_data
        draft = {"type": d["type"], "hostel_scope": d["hostel_scope"],
                 "target_departments": d.get("target_departments", []), "target_hostels": d.get("target_hostels", [])}
        t = _translate(services.validate_and_normalise, request.user, draft)
        n = services.audience_count(request.user.profile.college, t["departments"], d.get("target_roles", []), t["scope"], t["hostels"])
        return Response({"count": n, "scope": t["scope"], "departments": [x.id for x in t["departments"]]})
