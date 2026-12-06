from django.utils import timezone
from rest_framework import mixins, permissions, views, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.accounts.permissions import IsAccountActive
from . import services
from .models import Notification, TYPES
from .serializers import NotificationSerializer, PreferenceSerializer


class NotificationViewSet(mixins.ListModelMixin, mixins.DestroyModelMixin, viewsets.GenericViewSet):
    serializer_class = NotificationSerializer
    permission_classes = [permissions.IsAuthenticated, IsAccountActive]
    filterset_fields = ["type", "priority", "is_read"]

    def get_queryset(self):
        qs = Notification.objects.filter(user=self.request.user)
        p = self.request.query_params
        if p.get("unread") in ("1", "true"):
            qs = qs.filter(is_read=False)
        if p.get("category"):
            qs = qs.filter(type__in=[t for t, (_l, c) in TYPES.items() if c == p["category"]])
        return qs

    def list(self, request, *args, **kwargs):
        if request.query_params.get("page") in (None, "1"):
            services.generate_event_reminders(request.user)
        return super().list(request, *args, **kwargs)

    @action(detail=False, methods=["get"], url_path="unread-count")
    def unread_count(self, request):
        services.generate_event_reminders(request.user)
        qs = Notification.objects.filter(user=request.user, is_read=False)
        return Response({"unread": qs.count(), "urgent": qs.filter(priority__in=["high", "urgent"]).count()})

    @action(detail=True, methods=["post"])
    def read(self, request, pk=None):
        n = self.get_object()
        if not n.is_read:
            n.is_read, n.read_at = True, timezone.now()
            n.save(update_fields=["is_read", "read_at"])
        return Response(NotificationSerializer(n).data)

    @action(detail=False, methods=["post"], url_path="read-all")
    def read_all(self, request):
        n = Notification.objects.filter(user=request.user, is_read=False).update(is_read=True, read_at=timezone.now())
        return Response({"marked": n, "unread": 0})


class PreferencesView(views.APIView):
    permission_classes = [permissions.IsAuthenticated, IsAccountActive]

    def get(self, request):
        return Response(PreferenceSerializer(services.get_prefs(request.user)).data)

    def put(self, request):
        s = PreferenceSerializer(services.get_prefs(request.user), data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        s.save()
        return Response(s.data)
