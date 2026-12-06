from datetime import timedelta

from django.core.exceptions import PermissionDenied as DjangoPermissionDenied, ValidationError as DjangoValidationError
from django.utils import timezone
from rest_framework import mixins, permissions, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied as DRFPermissionDenied, ValidationError as DRFValidationError
from rest_framework.response import Response

from apps.accounts.permissions import IsAccountActive
from . import services
from .models import QueueService, QueueToken
from .serializers import (
    QueueServiceSerializer, QueueTokenSerializer, StaffTokenSerializer, JoinSerializer, FeedbackSerializer,
)


def _translate(fn, *args, **kwargs):
    """Run a service-layer call and map Django exceptions to DRF ones."""
    try:
        return fn(*args, **kwargs)
    except DjangoPermissionDenied as e:
        raise DRFPermissionDenied(str(e))
    except DjangoValidationError as e:
        raise DRFValidationError(e.messages[0] if getattr(e, "messages", None) else str(e))


class QueueServiceViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = QueueServiceSerializer
    permission_classes = [permissions.IsAuthenticated, IsAccountActive]
    pagination_class = None

    def get_queryset(self):
        return QueueService.objects.filter(college=self.request.user.profile.college, is_active=True)

    def _fresh(self, service):
        return Response(QueueServiceSerializer(service, context={"request": self.request}).data)

    @action(detail=True, methods=["post"])
    def join(self, request, pk=None):
        service = self.get_object()
        s = JoinSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        token = _translate(services.join, service, request.user, s.validated_data.get("purpose", ""))
        return Response(QueueTokenSerializer(token).data, status=201)

    @action(detail=True, methods=["post"], url_path="call-next")
    def call_next(self, request, pk=None):
        token = _translate(services.call_next, self.get_object(), request.user)
        return Response(StaffTokenSerializer(token).data)

    @action(detail=True, methods=["post"])
    def pause(self, request, pk=None):
        service = _translate(services.set_paused, self.get_object(), request.user, True)
        return self._fresh(service)

    @action(detail=True, methods=["post"])
    def resume(self, request, pk=None):
        service = _translate(services.set_paused, self.get_object(), request.user, False)
        return self._fresh(service)

    @action(detail=True, methods=["get"])
    def board(self, request, pk=None):
        """Operator view: who's being served, who's waiting, who was skipped."""
        service = self.get_object()
        if not services.can_operate(request.user, service):
            raise DRFPermissionDenied("You are not allowed to operate this queue.")
        services.expire_stale_tokens(service)
        qs = QueueToken.objects.filter(service=service, queue_date=services.today()).select_related("user__profile")
        return Response({
            "service": QueueServiceSerializer(service, context={"request": request}).data,
            "serving": StaffTokenSerializer(qs.filter(status="serving").first()).data if qs.filter(status="serving").exists() else None,
            "waiting": StaffTokenSerializer(qs.filter(status="waiting").order_by("number"), many=True).data,
            "skipped": StaffTokenSerializer(qs.filter(status="skipped").order_by("number"), many=True).data,
            "recently_served": StaffTokenSerializer(qs.filter(status="served").order_by("-finished_at")[:5], many=True).data,
        })

    @action(detail=True, methods=["get"], url_path="stats")
    def stats_view(self, request, pk=None):
        service = self.get_object()
        if not services.can_operate(request.user, service):
            raise DRFPermissionDenied("You are not allowed to view this queue's statistics.")
        return Response(services.stats(service))


class QueueTokenViewSet(mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = QueueTokenSerializer
    permission_classes = [permissions.IsAuthenticated, IsAccountActive]

    def get_queryset(self):
        # Scoped to the user's college; owner/operator checks happen in the service layer / retrieve.
        return QueueToken.objects.filter(service__college=self.request.user.profile.college).select_related("service", "user__profile")

    def retrieve(self, request, *args, **kwargs):
        token = self.get_object()
        if token.user_id != request.user.id and not services.can_operate(request.user, token.service):
            raise DRFPermissionDenied("You do not have access to this token.")
        return Response(QueueTokenSerializer(token).data)

    @action(detail=False, methods=["get"])
    def mine(self, request):
        for svc in QueueService.objects.filter(college=request.user.profile.college):
            services.expire_stale_tokens(svc)
        base = QueueToken.objects.filter(user=request.user).select_related("service")
        active = base.filter(status__in=QueueToken.ACTIVE_STATUSES, queue_date=services.today())
        cutoff = timezone.localdate() - timedelta(days=7)
        history = base.exclude(status__in=QueueToken.ACTIVE_STATUSES).filter(queue_date__gte=cutoff).order_by("-created_at")[:10]
        return Response({
            "active": QueueTokenSerializer(active, many=True).data,
            "history": QueueTokenSerializer(history, many=True).data,
        })

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        token = _translate(services.cancel, self.get_object(), request.user)
        return Response(QueueTokenSerializer(token).data)

    @action(detail=True, methods=["post"])
    def feedback(self, request, pk=None):
        s = FeedbackSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        token = _translate(services.give_feedback, self.get_object(), request.user,
                           s.validated_data["rating"], s.validated_data.get("comment", ""))
        return Response(QueueTokenSerializer(token).data)

    @action(detail=True, methods=["post"])
    def complete(self, request, pk=None):
        token = _translate(services.complete, self.get_object(), request.user)
        return Response(StaffTokenSerializer(token).data)

    @action(detail=True, methods=["post"])
    def skip(self, request, pk=None):
        token = _translate(services.skip, self.get_object(), request.user)
        return Response(StaffTokenSerializer(token).data)

    @action(detail=True, methods=["post"])
    def recall(self, request, pk=None):
        token = _translate(services.recall, self.get_object(), request.user)
        return Response(StaffTokenSerializer(token).data)
