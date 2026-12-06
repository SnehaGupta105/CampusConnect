"""
Notification delivery.

  notify(user, type, title, ...)      one person (in-app, plus email if they opted in)
  notify_many(users, type, title...)  broadcasts (in-app only, bulk insert)

Rules:
  * Emergencies and account/admin tasks are always delivered in-app; service and
    campus notifications respect each person's preferences.
  * Email is sent only for personal (single-recipient) notifications the person
    opted into. Broadcast email needs a background worker (Phase 9).
  * A failure here must NEVER break the action that triggered it: every public
    function swallows and logs its own errors.
  * Pass dedupe_key to make "notify once" idempotent.
"""
import logging
from datetime import timedelta

from django.conf import settings
from django.core.mail import send_mail
from django.utils import timezone

from .models import Notification, NotificationPreference, category_of

log = logging.getLogger(__name__)
BATCH = 500


def get_prefs(user) -> NotificationPreference:
    prefs, _ = NotificationPreference.objects.get_or_create(user=user)
    return prefs


def _in_app_allowed(prefs, category) -> bool:
    if category in ("safety", "account"):
        return True
    return prefs.in_app_service if category == "service" else prefs.in_app_campus


def _email_allowed(prefs, category) -> bool:
    return (category == "service" and prefs.email_service) or (category == "campus" and prefs.email_campus)


def notify(user, ntype, title, body="", link="", priority="normal", dedupe_key=""):
    try:
        if user is None or not getattr(user, "is_active", True):
            return None
        category = category_of(ntype)
        prefs = get_prefs(user)
        note = None
        if _in_app_allowed(prefs, category):
            fields = dict(type=ntype, title=title[:200], body=body[:500], link=link[:200], priority=priority)
            if dedupe_key:
                note, created = Notification.objects.get_or_create(user=user, dedupe_key=dedupe_key[:120], defaults=fields)
                if not created:
                    return None
            else:
                note = Notification.objects.create(user=user, **fields)
        if _email_allowed(prefs, category) and user.email and (note is not None or not dedupe_key):
            full_link = f"{settings.FRONTEND_URL}{link}" if link else settings.FRONTEND_URL
            send_mail(subject=f"CampusConnect: {title}", message=f"{body}\n\nOpen: {full_link}\n\nYou can change email notifications in Settings.",
                      from_email=settings.DEFAULT_FROM_EMAIL, recipient_list=[user.email], fail_silently=True)
        return note
    except Exception:  # noqa: BLE001 — see module docstring
        log.exception("notify() failed for user=%s type=%s", getattr(user, "id", None), ntype)
        return None


def notify_many(users, ntype, title, body="", link="", priority="normal", dedupe_prefix=""):
    """Broadcast to many users in one go. Returns how many were created."""
    try:
        ids = [u.id if hasattr(u, "id") else u for u in users]
        if not ids:
            return 0
        category = category_of(ntype)
        if category in ("service", "campus"):
            field = "in_app_service" if category == "service" else "in_app_campus"
            muted = set(NotificationPreference.objects.filter(user_id__in=ids, **{field: False}).values_list("user_id", flat=True))
            ids = [i for i in ids if i not in muted]
        rows = [Notification(user_id=i, type=ntype, title=title[:200], body=body[:500], link=link[:200], priority=priority,
                             dedupe_key=f"{dedupe_prefix}:{i}"[:120] if dedupe_prefix else "") for i in ids]
        created = Notification.objects.bulk_create(rows, batch_size=BATCH, ignore_conflicts=True)
        return len(created)
    except Exception:  # noqa: BLE001
        log.exception("notify_many() failed type=%s", ntype)
        return 0


def users_with_role(college, *role_names):
    from apps.accounts.models import User
    return User.objects.filter(is_active=True, profile__college=college, profile__role__name__in=role_names,
                               profile__verification_status__in=["approved", "not_required"])


# ------------------------------------------------------------------ event reminders
REMINDER_WINDOWS = [("24h", timedelta(hours=24), timedelta(hours=1), "normal", "tomorrow"), ("1h", timedelta(hours=1), timedelta(0), "high", "within the hour")]


def generate_event_reminders(user):
    """Create due reminders for events this user is registered for. Idempotent (dedupe_key), so it is
    safe to call on every notification fetch — that is how reminders appear without a scheduler.
    `manage.py send_event_reminders` does the same for everyone, for cron use."""
    try:
        from apps.events.models import EventRegistration
        now = timezone.now()
        regs = EventRegistration.objects.filter(user=user, status="registered", event__status="scheduled",
                                                event__starts_at__gt=now, event__starts_at__lte=now + timedelta(hours=24)).select_related("event")
        for reg in regs:
            until = reg.event.starts_at - now
            for tag, upper, lower, priority, when in REMINDER_WINDOWS:
                if lower < until <= upper:
                    notify(user, "event_reminder", f"Starting {when}: {reg.event.title}",
                           f"{reg.event.venue} · {timezone.localtime(reg.event.starts_at):%a %d %b, %I:%M %p}",
                           link=f"/events/{reg.event_id}", priority=priority, dedupe_key=f"evrem:{tag}:{reg.event_id}")
    except Exception:  # noqa: BLE001
        log.exception("generate_event_reminders failed for user=%s", getattr(user, "id", None))


def unread_count(user) -> int:
    return Notification.objects.filter(user=user, is_read=False).count()
