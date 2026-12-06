from django.core.exceptions import PermissionDenied, ValidationError as DjangoValidationError
from django.shortcuts import get_object_or_404
from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied as DRFPermissionDenied, ValidationError as DRFValidationError
from rest_framework.response import Response

from apps.accounts.models import User
from apps.accounts.permissions import IsAccountActive
from .models import Complaint
from .permissions import IsComplaintStaff, STAFF_ROLES
from .serializers import (
    ComplaintListSerializer, ComplaintDetailSerializer, ComplaintCreateSerializer,
    AssignComplaintSerializer, ComplaintNoteSerializer,
)
from . import services


def _role(user):
    profile = getattr(user, "profile", None)
    return profile.role.name if profile else None


class ComplaintViewSet(viewsets.ModelViewSet):
    permission_classes = [permissions.IsAuthenticated, IsAccountActive]
    filterset_fields = ["status", "category", "priority"]
    search_fields = ["title", "description", "location", "building"]
    ordering_fields = ["created_at", "updated_at", "priority"]
    http_method_names = ["get", "post", "head", "options"]  # mutations go through actions, not PUT/PATCH/DELETE

    def get_serializer_class(self):
        if self.action == "create":
            return ComplaintCreateSerializer
        if self.action == "list":
            return ComplaintListSerializer
        return ComplaintDetailSerializer

    def get_queryset(self):
        user = self.request.user
        profile = user.profile
        qs = Complaint.objects.select_related("reporter__profile", "assigned_to__profile").filter(college=profile.college)
        if user.is_superuser or profile.role.name in STAFF_ROLES:
            return qs
        # Everyone else only sees their own complaints.
        return qs.filter(reporter=user)

    def perform_create(self, serializer):
        college = self.request.user.profile.college
        ai = {}
        try:  # the AI suggestion is a bonus — it must never stop a complaint being filed
            from apps.ai_services import complaints as ai_complaints
            d = serializer.validated_data
            r = ai_complaints.classify(f"{d.get('title', '')} {d.get('description', '')}", college)
            ai = {"ai_category": r["category"], "ai_priority": r["priority"], "ai_confidence": r["confidence"]}
        except Exception:
            pass
        serializer.save(reporter=self.request.user, college=college, **ai)

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        if not (request.user.is_superuser or _role(request.user) in STAFF_ROLES or instance.reporter_id == request.user.id):
            raise DRFPermissionDenied("You do not have access to this complaint.")
        return Response(self.get_serializer(instance).data)

    @action(detail=True, methods=["post"], permission_classes=[permissions.IsAuthenticated, IsAccountActive, IsComplaintStaff])
    def assign(self, request, pk=None):
        complaint = self.get_object()
        serializer = AssignComplaintSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        assignee_id = serializer.validated_data.get("assigned_to", request.user.id)
        assignee = get_object_or_404(User, id=assignee_id)
        try:
            services.assign(complaint, request.user, assignee)
        except (DjangoValidationError, PermissionDenied) as e:
            return Response({"detail": str(e)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(ComplaintDetailSerializer(complaint).data)

    @action(detail=True, methods=["post"], permission_classes=[permissions.IsAuthenticated, IsAccountActive, IsComplaintStaff])
    def start(self, request, pk=None):
        return self._do_transition(request, Complaint.STATUS_IN_PROGRESS)

    @action(detail=True, methods=["post"], permission_classes=[permissions.IsAuthenticated, IsAccountActive, IsComplaintStaff])
    def resolve(self, request, pk=None):
        return self._do_transition(request, Complaint.STATUS_RESOLVED)

    @action(detail=True, methods=["post"], permission_classes=[permissions.IsAuthenticated, IsAccountActive, IsComplaintStaff])
    def close(self, request, pk=None):
        return self._do_transition(request, Complaint.STATUS_CLOSED)

    @action(detail=True, methods=["post"], permission_classes=[permissions.IsAuthenticated, IsAccountActive])
    def verify(self, request, pk=None):
        """Reporter confirms the fix actually worked."""
        return self._do_transition(request, Complaint.STATUS_USER_VERIFIED)

    @action(detail=True, methods=["post"], permission_classes=[permissions.IsAuthenticated, IsAccountActive])
    def reopen(self, request, pk=None):
        """Reporter says the issue isn't actually fixed."""
        return self._do_transition(request, Complaint.STATUS_IN_PROGRESS)

    def _do_transition(self, request, new_status):
        complaint = self.get_object()
        serializer = ComplaintNoteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            services.transition(complaint, new_status, request.user, note=serializer.validated_data.get("note", ""))
        except DjangoValidationError as e:
            raise DRFValidationError(str(e))
        except PermissionDenied as e:
            raise DRFPermissionDenied(str(e))
        return Response(ComplaintDetailSerializer(complaint).data)
