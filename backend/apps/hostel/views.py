from django.core.exceptions import PermissionDenied as DjangoPermissionDenied, ValidationError as DjangoValidationError
from django.db.models import Q
from django.utils import timezone
from rest_framework import mixins, permissions, views, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied as DRFPermissionDenied, ValidationError as DRFValidationError
from rest_framework.response import Response

from apps.accounts.permissions import IsAccountActive
from . import services
from .models import HostelInfoItem, LeaveRequest, RoomRequest
from .serializers import (
    DecisionSerializer, HostelInfoItemSerializer, LeaveCreateSerializer, LeaveRequestSerializer,
    RoomDecisionSerializer, RoomRequestCreateSerializer, RoomRequestSerializer,
)


class IsHostelMember(permissions.BasePermission):
    """The Hostel module exists only for residents (and hostel staff / admins)."""
    message = "The Hostel section is only available to hostel residents."

    def has_permission(self, request, view):
        return request.user.is_authenticated and services.is_member(request.user)


def _translate(fn, *a, **kw):
    try:
        return fn(*a, **kw)
    except DjangoPermissionDenied as e:
        raise DRFPermissionDenied(str(e))
    except DjangoValidationError as e:
        raise DRFValidationError(e.messages[0] if getattr(e, "messages", None) else str(e))


BASE_PERMS = [permissions.IsAuthenticated, IsAccountActive, IsHostelMember]


class OverviewView(views.APIView):
    permission_classes = BASE_PERMS

    def get(self, request):
        p = request.user.profile
        staff = services.is_staff(request.user)
        h = p.hostel
        data = {
            "is_staff": staff,
            "hostel": {"id": h.id, "name": h.name, "type": h.get_hostel_type_display(),
                       "warden_name": h.warden_name, "warden_contact": h.warden_contact} if h else None,
            "room": p.room.room_number if p.room_id else None,
        }
        if staff:
            data["pending_leave"] = LeaveRequest.objects.filter(college=p.college, status="pending").count()
            data["pending_room_requests"] = RoomRequest.objects.filter(college=p.college, status="pending").count()
        else:
            data["pending_leave"] = LeaveRequest.objects.filter(user=request.user, status="pending").count()
            data["pending_room_requests"] = RoomRequest.objects.filter(user=request.user, status="pending").count()
            data["upcoming_leave"] = LeaveRequestSerializer(
                LeaveRequest.objects.filter(user=request.user, status="approved").order_by("from_at").exclude(to_at__lt=timezone.now())[:1],
                many=True, context={"request": request}).data
        return Response(data)


class HostelInfoViewSet(mixins.ListModelMixin, mixins.CreateModelMixin, mixins.DestroyModelMixin, viewsets.GenericViewSet):
    serializer_class = HostelInfoItemSerializer
    permission_classes = BASE_PERMS
    filterset_fields = ["kind"]
    pagination_class = None

    def get_queryset(self):
        p = self.request.user.profile
        qs = HostelInfoItem.objects.filter(college=p.college).select_related("hostel")
        if services.is_staff(self.request.user):
            return qs
        return qs.filter(Q(hostel__isnull=True) | Q(hostel_id=p.hostel_id))

    def perform_create(self, serializer):
        _translate(services.require_staff, self.request.user)
        hostel = serializer.validated_data.get("hostel")
        if hostel and hostel.college_id != self.request.user.profile.college_id:
            raise DRFValidationError("That hostel belongs to a different college.")
        serializer.save(college=self.request.user.profile.college, created_by=self.request.user)

    def perform_destroy(self, instance):
        _translate(services.require_staff, self.request.user)
        instance.delete()


class LeaveRequestViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.CreateModelMixin, viewsets.GenericViewSet):
    permission_classes = BASE_PERMS
    filterset_fields = ["status"]

    def get_serializer_class(self):
        return LeaveCreateSerializer if self.action == "create" else LeaveRequestSerializer

    def get_queryset(self):
        qs = LeaveRequest.objects.filter(college=self.request.user.profile.college).select_related(
            "user__profile__room", "hostel", "decided_by__profile")
        return qs if services.is_staff(self.request.user) else qs.filter(user=self.request.user)

    def create(self, request, *args, **kwargs):
        s = LeaveCreateSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        obj = _translate(services.create_leave, request.user, dict(s.validated_data))
        return Response(LeaveRequestSerializer(obj, context={"request": request}).data, status=201)

    @action(detail=True, methods=["post"])
    def decide(self, request, pk=None):
        s = DecisionSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        obj = _translate(services.decide_leave, self.get_object(), request.user, s.validated_data["approve"], s.validated_data.get("note", ""))
        return Response(LeaveRequestSerializer(obj, context={"request": request}).data)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        obj = _translate(services.cancel_leave, self.get_object(), request.user)
        return Response(LeaveRequestSerializer(obj, context={"request": request}).data)


class RoomRequestViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.CreateModelMixin, viewsets.GenericViewSet):
    permission_classes = BASE_PERMS
    filterset_fields = ["status", "request_type"]

    def get_serializer_class(self):
        return RoomRequestCreateSerializer if self.action == "create" else RoomRequestSerializer

    def get_queryset(self):
        qs = RoomRequest.objects.filter(college=self.request.user.profile.college).select_related("user__profile__room", "hostel")
        return qs if services.is_staff(self.request.user) else qs.filter(user=self.request.user)

    def create(self, request, *args, **kwargs):
        s = RoomRequestCreateSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        obj = _translate(services.create_room_request, request.user, dict(s.validated_data))
        return Response(RoomRequestSerializer(obj, context={"request": request}).data, status=201)

    @action(detail=True, methods=["post"])
    def decide(self, request, pk=None):
        s = RoomDecisionSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        obj = _translate(services.decide_room_request, self.get_object(), request.user, s.validated_data["status"], s.validated_data.get("response", ""))
        return Response(RoomRequestSerializer(obj, context={"request": request}).data)
