import re
from datetime import datetime, time

from django.core.exceptions import PermissionDenied as DjangoPermissionDenied, ValidationError as DjangoValidationError
from django.http import HttpResponse
from django.utils import timezone
from django.utils.dateparse import parse_date, parse_datetime
from rest_framework import mixins, permissions, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied as DRFPermissionDenied, ValidationError as DRFValidationError
from rest_framework.response import Response

from apps.accounts.permissions import IsAccountActive
from . import services
from .models import Event, EventRegistration, TYPE_CHOICES
from .serializers import EventCreateSerializer, EventSerializer, RegistrantSerializer


def _translate(fn, *a, **kw):
    try:
        return fn(*a, **kw)
    except DjangoPermissionDenied as e:
        raise DRFPermissionDenied(str(e))
    except DjangoValidationError as e:
        raise DRFValidationError(e.messages[0] if getattr(e, "messages", None) else str(e))


DATE_ONLY = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def _as_dt(value, end_of_day=False):
    """Accepts YYYY-MM-DD (whole-day bounds) or a full ISO datetime; always returns an aware datetime.
    NB: Python 3.11+ parses a bare date as a *naive midnight datetime*, so date-only input
    must be detected first or `to=2026-10-13` would silently mean the very start of that day."""
    if DATE_ONLY.match(value):
        d = parse_date(value)
        if d is None:
            raise DRFValidationError("Invalid date.")
        return timezone.make_aware(datetime.combine(d, time.max if end_of_day else time.min))
    dt = parse_datetime(value)
    if dt is None:
        raise DRFValidationError("Dates must be ISO formatted (YYYY-MM-DD or a full timestamp).")
    return timezone.make_aware(dt) if timezone.is_naive(dt) else dt


class EventViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.CreateModelMixin, viewsets.GenericViewSet):
    permission_classes = [permissions.IsAuthenticated, IsAccountActive]
    filterset_fields = ["type", "status"]
    search_fields = ["title", "description", "venue", "club"]

    def get_serializer_class(self):
        return EventCreateSerializer if self.action == "create" else EventSerializer

    def get_serializer_context(self):
        return {**super().get_serializer_context(), "request": self.request}

    def get_queryset(self):
        p = self.request.query_params
        user = self.request.user
        qs = Event.objects.filter(college=user.profile.college).select_related("organizer__profile")
        if self.action == "list":
            now = timezone.now()
            scope = p.get("scope", "upcoming")
            if scope == "upcoming":
                qs = qs.filter(ends_at__gte=now)
            elif scope == "past":
                qs = qs.filter(ends_at__lt=now).order_by("-starts_at")
            if p.get("from"):
                qs = qs.filter(ends_at__gte=_as_dt(p["from"]))
            if p.get("to"):
                qs = qs.filter(starts_at__lte=_as_dt(p["to"], end_of_day=True))
            if p.get("registered") in ("1", "true"):
                qs = qs.filter(registrations__user=user, registrations__status__in=["registered", "waitlisted"])
        return qs

    def create(self, request, *args, **kwargs):
        s = EventCreateSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        if not services.can_organise(request.user, s.validated_data["type"]):
            raise DRFPermissionDenied("Your role can't organise this type of event.")
        ev = s.save(college=request.user.profile.college, organizer=request.user)
        return Response(EventSerializer(ev, context=self.get_serializer_context()).data, status=201)

    @action(detail=False, methods=["get"], url_path="organiser-types")
    def organiser_types(self, request):
        labels = dict(TYPE_CHOICES)
        return Response([{"value": t, "label": labels[t]} for t in services.organiser_types(request.user)])

    def _fresh(self, ev):
        return Response(EventSerializer(Event.objects.get(pk=ev.pk), context=self.get_serializer_context()).data)

    @action(detail=True, methods=["post"])
    def register(self, request, pk=None):
        ev = self.get_object()
        _translate(services.register, ev, request.user)
        return self._fresh(ev)

    @action(detail=True, methods=["post"])
    def unregister(self, request, pk=None):
        ev = self.get_object()
        _translate(services.unregister, ev, request.user)
        return self._fresh(ev)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        ev = _translate(services.cancel_event, self.get_object(), request.user)
        return self._fresh(ev)

    @action(detail=True, methods=["get"])
    def registrants(self, request, pk=None):
        ev = self.get_object()
        if not services.can_manage(request.user, ev):
            raise DRFPermissionDenied("Only the organiser or an administrator can see who registered.")
        qs = ev.registrations.exclude(status="cancelled").select_related("user__profile__department")
        return Response(RegistrantSerializer(qs, many=True).data)

    @action(detail=True, methods=["get"])
    def ics(self, request, pk=None):
        ev = self.get_object()
        resp = HttpResponse(services.build_ics(ev), content_type="text/calendar; charset=utf-8")
        resp["Content-Disposition"] = f'attachment; filename="event-{ev.pk}.ics"'
        return resp
