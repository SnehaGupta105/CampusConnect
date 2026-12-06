from django.core.exceptions import PermissionDenied as DjangoPermissionDenied, ValidationError as DjangoValidationError
from rest_framework import mixins, permissions, views, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied as DRFPermissionDenied, ValidationError as DRFValidationError
from rest_framework.response import Response

from apps.accounts.permissions import IsAccountActive
from apps.campuses.models import Hostel
from . import services
from .models import FoodWasteLog, MessFeedback
from .serializers import (
    FeedbackCreateSerializer, FeedbackResponseSerializer, FeedbackSerializer, MenuEditorSerializer,
    WasteLogCreateSerializer, WasteLogSerializer,
)


class IsMessMember(permissions.BasePermission):
    message = "The Mess section is only available to hostel residents."

    def has_permission(self, request, view):
        return request.user.is_authenticated and services.is_member(request.user)


BASE_PERMS = [permissions.IsAuthenticated, IsAccountActive, IsMessMember]


def _translate(fn, *a, **kw):
    try:
        return fn(*a, **kw)
    except DjangoPermissionDenied as e:
        raise DRFPermissionDenied(str(e))
    except DjangoValidationError as e:
        raise DRFValidationError(e.messages[0] if getattr(e, "messages", None) else str(e))


class MenuView(views.APIView):
    """GET /api/mess/menu/ — the whole week, with today's meals marked upcoming/serving/over."""
    permission_classes = BASE_PERMS

    def get(self, request):
        return Response(services.week_menu(request.user))


class MenuEditorView(views.APIView):
    """GET/PUT /api/mess/menu/editor/?hostel=all|<id> — staff edit one scope at a time."""
    permission_classes = BASE_PERMS

    def _hostel(self, request, raw):
        if raw in (None, "", "all"):
            return None
        try:
            h = Hostel.objects.get(pk=int(raw), college=request.user.profile.college)
        except (ValueError, Hostel.DoesNotExist):
            raise DRFValidationError("Unknown hostel.")
        return h

    def get(self, request):
        _translate(services.require_staff, request.user)
        return Response(services.editor_view(request.user, self._hostel(request, request.query_params.get("hostel"))))

    def put(self, request):
        s = MenuEditorSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = s.validated_data
        _translate(services.save_menu, request.user, d.get("hostel"), d.get("menu", []), d.get("timings", []))
        return Response(services.editor_view(request.user, d.get("hostel")))


class FeedbackViewSet(mixins.ListModelMixin, mixins.CreateModelMixin, viewsets.GenericViewSet):
    permission_classes = BASE_PERMS
    filterset_fields = ["kind", "status", "meal"]

    def get_serializer_class(self):
        return FeedbackCreateSerializer if self.action == "create" else FeedbackSerializer

    def get_queryset(self):
        qs = MessFeedback.objects.filter(college=self.request.user.profile.college).select_related(
            "user__profile", "hostel", "responded_by__profile")
        return qs if services.is_staff(self.request.user) else qs.filter(user=self.request.user)

    def create(self, request, *args, **kwargs):
        s = FeedbackCreateSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        obj = _translate(services.create_feedback, request.user, dict(s.validated_data))
        return Response(FeedbackSerializer(obj, context={"request": request}).data, status=201)

    @action(detail=True, methods=["post"])
    def respond(self, request, pk=None):
        s = FeedbackResponseSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        obj = _translate(services.respond_feedback, self.get_object(), request.user, s.validated_data["status"], s.validated_data["response"])
        return Response(FeedbackSerializer(obj, context={"request": request}).data)

    @action(detail=False, methods=["get"])
    def summary(self, request):
        _translate(services.require_staff, request.user)
        return Response(services.feedback_summary(request.user.profile.college))


class WasteView(views.APIView):
    """GET: wastage summary (+ recent logs) for the last 7 days. POST (staff): log a meal and
    optionally post the leftovers straight to MealShare in the same step."""
    permission_classes = BASE_PERMS

    def get(self, request):
        p = request.user.profile
        logs = FoodWasteLog.objects.filter(college=p.college).select_related("hostel")
        if not services.is_staff(request.user):
            from django.db.models import Q
            logs = logs.filter(Q(hostel__isnull=True) | Q(hostel_id=p.hostel_id))
        return Response({"summary": services.waste_summary(request.user), "recent": WasteLogSerializer(logs[:10], many=True).data})

    def post(self, request):
        s = WasteLogCreateSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = dict(s.validated_data)
        share = d.pop("share", None)
        log = _translate(services.log_waste, request.user, d, share)
        return Response(WasteLogSerializer(log).data, status=201)
