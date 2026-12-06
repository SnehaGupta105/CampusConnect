from collections import Counter
from datetime import timedelta

from django.core.exceptions import PermissionDenied, ValidationError
from django.db import IntegrityError, transaction
from django.utils import timezone

from .models import QueueService, QueueToken
from apps.accounts.services import log_action
from apps.notifications.services import notify


def _notify_called(token):
    """'It's your turn' for the person just called, 'almost up' for the next few in line."""
    notify(token.user, "queue_turn", f"It's your turn at {token.service.name}", f"Token {token.label} — please go to the counter now.",
           "/queue", "urgent", f"qturn:{token.id}")
    waiting = QueueToken.objects.filter(service=token.service, queue_date=token.queue_date, status=QueueToken.STATUS_WAITING).order_by("number")[:TURN_SOON_THRESHOLD]
    for ahead, nxt in enumerate(waiting, start=1):
        notify(nxt.user, "queue_turn", f"Almost your turn at {token.service.name}", f"Token {nxt.label} — {ahead} {'person' if ahead == 1 else 'people'} ahead of you. Start heading over.",
               "/queue", "high", f"qsoon:{nxt.id}")

MIN_SAMPLES_FOR_LIVE_AVERAGE = 3
TURN_SOON_THRESHOLD = 2  # "you're almost up" when this many people (or fewer) are ahead


def today():
    return timezone.localdate()


# ---------------------------------------------------------------- permissions
def can_operate(user, service: QueueService) -> bool:
    if not user.is_authenticated:
        return False
    if user.is_superuser:
        return True
    profile = getattr(user, "profile", None)
    if not profile or not profile.is_account_active or profile.college_id != service.college_id:
        return False
    if profile.role.name == "admin":
        return True
    return bool(service.staff_role) and profile.role.name == service.staff_role


def _require_operator(user, service):
    if not can_operate(user, service):
        raise PermissionDenied("You are not allowed to operate this queue.")


# ------------------------------------------------------------------- housekeeping
def expire_stale_tokens(service: QueueService):
    """Tokens still live from a previous day can never be served: free them
    so the one-live-token-per-user rule doesn't block people tomorrow.
    Done lazily on read/join (no scheduler until Phase 9)."""
    QueueToken.objects.filter(
        service=service, queue_date__lt=today(), status__in=QueueToken.ACTIVE_STATUSES
    ).update(status=QueueToken.STATUS_EXPIRED, finished_at=timezone.now())


def _todays(service):
    return QueueToken.objects.filter(service=service, queue_date=today())


# ------------------------------------------------------------------- estimates
def avg_service_minutes(service: QueueService) -> int:
    durations = [
        (t.finished_at - t.called_at).total_seconds() / 60
        for t in _todays(service).filter(status=QueueToken.STATUS_SERVED, called_at__isnull=False, finished_at__isnull=False)
        .order_by("-finished_at")[:20]
    ]
    if len(durations) < MIN_SAMPLES_FOR_LIVE_AVERAGE:
        return service.default_service_minutes
    return max(1, round(sum(durations) / len(durations)))


def people_ahead(token: QueueToken) -> int:
    if token.status != QueueToken.STATUS_WAITING:
        return 0
    qs = _todays(token.service)
    ahead = qs.filter(status=QueueToken.STATUS_WAITING, number__lt=token.number).count()
    if qs.filter(status=QueueToken.STATUS_SERVING).exists():
        ahead += 1
    return ahead


def estimated_wait_minutes(token: QueueToken) -> int:
    return people_ahead(token) * avg_service_minutes(token.service)


def snapshot(service: QueueService) -> dict:
    expire_stale_tokens(service)
    qs = _todays(service)
    serving = qs.filter(status=QueueToken.STATUS_SERVING).first()
    waiting = qs.filter(status=QueueToken.STATUS_WAITING).count()
    avg = avg_service_minutes(service)
    return {
        "now_serving": serving.label if serving else None,
        "waiting_count": waiting,
        "avg_service_minutes": avg,
        "estimated_wait_minutes": (waiting + (1 if serving else 0)) * avg,
    }


# ------------------------------------------------------------------ student actions
def join(service: QueueService, user, purpose: str = "") -> QueueToken:
    profile = user.profile
    if profile.college_id != service.college_id:
        raise PermissionDenied("This queue belongs to a different college.")
    if not service.is_active or service.status == QueueService.STATUS_CLOSED:
        raise ValidationError("This queue is closed.")
    if service.status == QueueService.STATUS_PAUSED:
        raise ValidationError("This queue is paused right now. Please try again shortly.")

    expire_stale_tokens(service)
    for _attempt in range(3):
        try:
            with transaction.atomic():
                # Lock the service row so two people joining at once can't get the same number
                # (a no-op on SQLite; real row lock on PostgreSQL).
                locked = QueueService.objects.select_for_update().get(pk=service.pk)
                if QueueToken.objects.filter(service=locked, user=user, status__in=QueueToken.ACTIVE_STATUSES).exists():
                    raise ValidationError("You already have an active token for this queue.")
                last = _todays(locked).order_by("-number").first()
                return QueueToken.objects.create(
                    service=locked, user=user, queue_date=today(),
                    number=(last.number + 1) if last else 1, purpose=purpose,
                )
        except IntegrityError:
            # Lost a race on the unique constraints: loop and recompute the number.
            continue
    raise ValidationError("The queue is very busy right now — please try again.")


def cancel(token: QueueToken, user) -> QueueToken:
    if token.user_id != user.id:
        raise PermissionDenied("You can only cancel your own token.")
    if token.status != QueueToken.STATUS_WAITING:
        raise ValidationError("Only a waiting token can be cancelled.")
    token.status = QueueToken.STATUS_CANCELLED
    token.finished_at = timezone.now()
    token.save(update_fields=["status", "finished_at"])
    return token


def give_feedback(token: QueueToken, user, rating: int, comment: str = "") -> QueueToken:
    if token.user_id != user.id:
        raise PermissionDenied("You can only rate your own visit.")
    if token.status != QueueToken.STATUS_SERVED:
        raise ValidationError("You can rate a visit after you've been served.")
    if token.feedback_rating is not None:
        raise ValidationError("You've already left feedback for this visit.")
    if not 1 <= rating <= 5:
        raise ValidationError("Rating must be between 1 and 5.")
    token.feedback_rating = rating
    token.feedback_comment = comment[:300]
    token.save(update_fields=["feedback_rating", "feedback_comment"])
    return token


# ------------------------------------------------------------------ staff actions
def call_next(service: QueueService, actor) -> QueueToken:
    _require_operator(actor, service)
    if service.status != QueueService.STATUS_OPEN:
        raise ValidationError("Resume the queue before calling the next person.")
    expire_stale_tokens(service)
    with transaction.atomic():
        locked = QueueService.objects.select_for_update().get(pk=service.pk)
        qs = _todays(locked)
        if qs.filter(status=QueueToken.STATUS_SERVING).exists():
            raise ValidationError("Finish or skip the current token before calling the next one.")
        nxt = qs.filter(status=QueueToken.STATUS_WAITING).order_by("number").first()
        if nxt is None:
            raise ValidationError("Nobody is waiting.")
        nxt.status = QueueToken.STATUS_SERVING
        nxt.called_at = timezone.now()
        nxt.save(update_fields=["status", "called_at"])
    _notify_called(nxt)
    return nxt


def _finish(token: QueueToken, actor, new_status: str) -> QueueToken:
    _require_operator(actor, token.service)
    if token.status != QueueToken.STATUS_SERVING:
        raise ValidationError("Only the token currently being served can be completed or skipped.")
    token.status = new_status
    token.finished_at = timezone.now()
    token.save(update_fields=["status", "finished_at"])
    return token


def complete(token, actor):
    return _finish(token, actor, QueueToken.STATUS_SERVED)


def skip(token, actor):
    token = _finish(token, actor, QueueToken.STATUS_SKIPPED)
    notify(token.user, "queue_turn", f"You were skipped at {token.service.name}",
           "You weren't at the counter when called. Speak to the staff to be recalled.", "/queue", "high", f"qskip:{token.id}")
    return token


def recall(token: QueueToken, actor) -> QueueToken:
    """Bring a skipped person (who has now turned up) back to the counter."""
    _require_operator(actor, token.service)
    if token.status != QueueToken.STATUS_SKIPPED or token.queue_date != today():
        raise ValidationError("Only a token skipped today can be recalled.")
    if _todays(token.service).filter(status=QueueToken.STATUS_SERVING).exists():
        raise ValidationError("Finish or skip the current token before recalling someone.")
    if QueueToken.objects.filter(service=token.service, user=token.user, status__in=QueueToken.ACTIVE_STATUSES).exists():
        raise ValidationError("This person already has another active token.")
    token.status = QueueToken.STATUS_SERVING
    token.called_at = timezone.now()
    token.finished_at = None
    token.save(update_fields=["status", "called_at", "finished_at"])
    notify(token.user, "queue_turn", f"You've been recalled at {token.service.name}", f"Token {token.label} — please come to the counter now.",
           "/queue", "urgent", f"qrecall:{token.id}")
    return token


def set_paused(service: QueueService, actor, paused: bool) -> QueueService:
    _require_operator(actor, service)
    if service.status == QueueService.STATUS_CLOSED:
        raise ValidationError("This queue is closed.")
    service.status = QueueService.STATUS_PAUSED if paused else QueueService.STATUS_OPEN
    service.save(update_fields=["status"])
    log_action(actor, "queue_paused" if paused else "queue_resumed", service.name, {"id": service.id})
    return service


# ------------------------------------------------------------------------ stats
def stats(service: QueueService) -> dict:
    expire_stale_tokens(service)
    qs = _todays(service)
    counts = Counter(qs.values_list("status", flat=True))

    waits = [(t.called_at - t.created_at).total_seconds() / 60 for t in qs.filter(called_at__isnull=False)]
    served = qs.filter(status=QueueToken.STATUS_SERVED, called_at__isnull=False, finished_at__isnull=False)
    service_times = [(t.finished_at - t.called_at).total_seconds() / 60 for t in served]

    since = timezone.now() - timedelta(days=7)
    hours = Counter(timezone.localtime(c).hour for c in
                    QueueToken.objects.filter(service=service, created_at__gte=since).values_list("created_at", flat=True))

    ratings = list(QueueToken.objects.filter(
        service=service, feedback_rating__isnull=False, created_at__gte=timezone.now() - timedelta(days=30)
    ).values_list("feedback_rating", flat=True))

    return {
        "today": {
            "issued": sum(counts.values()),
            "waiting": counts.get("waiting", 0),
            "serving": counts.get("serving", 0),
            "served": counts.get("served", 0),
            "skipped": counts.get("skipped", 0),
            "cancelled": counts.get("cancelled", 0),
        },
        "avg_wait_minutes": round(sum(waits) / len(waits), 1) if waits else None,
        "avg_service_minutes": round(sum(service_times) / len(service_times), 1) if service_times else None,
        "peak_hours_last_7_days": [{"hour": h, "tokens": hours.get(h, 0)} for h in range(24)],
        "avg_rating_last_30_days": round(sum(ratings) / len(ratings), 2) if ratings else None,
        "rating_count_last_30_days": len(ratings),
    }
