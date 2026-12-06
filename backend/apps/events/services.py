from datetime import timezone as dt_timezone

from django.core.exceptions import PermissionDenied, ValidationError
from django.db import transaction
from django.utils import timezone

from .models import Event, EventRegistration, ORGANISER_ROLES
from apps.accounts.services import log_action
from apps.notifications.services import notify, notify_many


def _notify_registration(event, user, reg):
    waitlisted = reg.status == EventRegistration.STATUS_WAITLISTED
    notify(user, "event_update", f"{'On the waitlist for' if waitlisted else 'Registered for'} {event.title}",
           f"{event.venue} · {timezone.localtime(event.starts_at):%a %d %b, %I:%M %p}" + (" · we'll tell you if a seat opens." if waitlisted else ""),
           f"/events/{event.id}", "normal", f"evreg:{event.id}:{reg.id}:{reg.status}:{reg.joined_at.timestamp()}")

R = EventRegistration


def _role(user):
    p = getattr(user, "profile", None)
    return p.role.name if p else None


def is_admin(user):
    return user.is_superuser or _role(user) == "admin"


def can_organise(user, event_type: str) -> bool:
    return user.is_superuser or _role(user) in ORGANISER_ROLES.get(event_type, set())


def organiser_types(user):
    return [t for t in ORGANISER_ROLES if can_organise(user, t)]


def can_manage(user, event: Event) -> bool:
    return is_admin(user) or event.organizer_id == user.id


def registered_count(event) -> int:
    return event.registrations.filter(status=R.STATUS_REGISTERED).count()


def spots_left(event):
    if event.capacity is None:
        return None
    return max(0, event.capacity - registered_count(event))


def registration_open(event) -> bool:
    now = timezone.now()
    if event.status != Event.STATUS_SCHEDULED or not event.registration_required or event.starts_at <= now:
        return False
    return event.registration_deadline is None or now <= event.registration_deadline


def register(event: Event, user) -> EventRegistration:
    if event.college_id != user.profile.college_id:
        raise PermissionDenied("This event belongs to a different college.")
    if event.status == Event.STATUS_CANCELLED:
        raise ValidationError("This event has been cancelled.")
    if not event.registration_required:
        raise ValidationError("No registration is needed for this event — just turn up.")
    if not registration_open(event):
        raise ValidationError("Registration for this event has closed.")
    with transaction.atomic():
        locked = Event.objects.select_for_update().get(pk=event.pk)
        reg = R.objects.filter(event=locked, user=user).first()
        if reg and reg.status in (R.STATUS_REGISTERED, R.STATUS_WAITLISTED):
            raise ValidationError("You're already on the list for this event.")
        full = locked.capacity is not None and registered_count(locked) >= locked.capacity
        status = R.STATUS_WAITLISTED if full else R.STATUS_REGISTERED
        if reg:
            reg.status, reg.joined_at = status, timezone.now()
            reg.save(update_fields=["status", "joined_at"])
        else:
            reg = R.objects.create(event=locked, user=user, status=status, joined_at=timezone.now())
    _notify_registration(event, user, reg)
    return reg


def unregister(event: Event, user) -> EventRegistration:
    with transaction.atomic():
        locked = Event.objects.select_for_update().get(pk=event.pk)
        reg = R.objects.filter(event=locked, user=user, status__in=[R.STATUS_REGISTERED, R.STATUS_WAITLISTED]).first()
        if not reg:
            raise ValidationError("You're not registered for this event.")
        was_registered = reg.status == R.STATUS_REGISTERED
        reg.status = R.STATUS_CANCELLED
        reg.save(update_fields=["status"])
        if was_registered:
            _promote_from_waitlist(locked)
        return reg


def _promote_from_waitlist(event):
    while event.capacity is None or registered_count(event) < event.capacity:
        nxt = R.objects.filter(event=event, status=R.STATUS_WAITLISTED).order_by("joined_at").first()
        if not nxt:
            return
        nxt.status = R.STATUS_REGISTERED
        nxt.save(update_fields=["status"])
        notify(nxt.user, "event_update", f"A seat opened up — you're registered for {event.title}", "You were on the waitlist and have been moved onto the list.",
               f"/events/{event.id}", "high", f"evpromo:{event.id}:{nxt.id}:{nxt.joined_at.timestamp()}")


def cancel_event(event: Event, actor) -> Event:
    if not can_manage(actor, event):
        raise PermissionDenied("Only the organiser or an administrator can cancel this event.")
    if event.status == Event.STATUS_CANCELLED:
        raise ValidationError("This event is already cancelled.")
    event.status = Event.STATUS_CANCELLED
    event.save(update_fields=["status"])
    log_action(actor, "event_cancelled", event.title, {"id": event.id})
    notify_many(list(event.registrations.filter(status__in=["registered", "waitlisted"]).values_list("user_id", flat=True)), "event_update",
                f"Cancelled: {event.title}", f"{event.venue} · this event has been cancelled by the organiser.", f"/events/{event.id}", "high",
                dedupe_prefix=f"evcancel:{event.id}")
    return event


# ------------------------------------------------------------------ calendar export
def _ics_escape(text: str) -> str:
    return (text or "").replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\r\n", "\\n").replace("\n", "\\n")


def _ics_dt(dt) -> str:
    return dt.astimezone(dt_timezone.utc).strftime("%Y%m%dT%H%M%SZ")


def build_ics(event: Event, reminder_minutes: int = 30) -> str:
    """A standards-compliant single-event .ics with a built-in reminder, so
    the user's own calendar app does the reminding (works offline, no push
    infrastructure needed)."""
    lines = [
        "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//CampusConnect//Events//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
        "BEGIN:VEVENT",
        f"UID:event-{event.pk}@campusconnect",
        f"DTSTAMP:{_ics_dt(timezone.now())}",
        f"DTSTART:{_ics_dt(event.starts_at)}",
        f"DTEND:{_ics_dt(event.ends_at)}",
        f"SUMMARY:{_ics_escape(event.title)}",
        f"LOCATION:{_ics_escape(event.venue)}",
        f"DESCRIPTION:{_ics_escape(event.description)}",
        f"STATUS:{'CANCELLED' if event.status == Event.STATUS_CANCELLED else 'CONFIRMED'}",
        "BEGIN:VALARM", "ACTION:DISPLAY", f"DESCRIPTION:{_ics_escape(event.title)} starts soon", f"TRIGGER:-PT{reminder_minutes}M", "END:VALARM",
        "END:VEVENT", "END:VCALENDAR",
    ]
    return "\r\n".join(lines) + "\r\n"
