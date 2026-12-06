from django.core.exceptions import PermissionDenied, ValidationError
from django.utils import timezone

from apps.ai_services import matching
from .models import LostItem, FoundItem, LostFoundMatch, ClaimRequest
from apps.notifications.services import notify


def _notify_pair(lost, found):
    """Both sides hear about a possible match once (dedupe), without exposing each other's identity."""
    if lost.reporter_id == found.finder_id:
        return
    notify(lost.reporter, "lost_found_match", f"Possible match for your lost “{lost.item_name}”",
           f"Someone reported finding “{found.item_name}”. Check the details and claim it if it's yours.",
           f"/lost-found/lost/{lost.id}", "high", f"lfm:{lost.id}:{found.id}:lost")
    notify(found.finder, "lost_found_match", f"Someone may be looking for “{found.item_name}”",
           f"A matching lost report was filed (“{lost.item_name}”).", f"/lost-found/found/{found.id}", "normal", f"lfm:{lost.id}:{found.id}:found")

MATCH_THRESHOLD = matching.THRESHOLD
MAX_SUGGESTIONS_PER_ITEM = 5
# Items that already have a possible match stay candidates: a better report may arrive later.
# (Claimed / closed / handed-over items are out.)
OPEN_STATES = [LostItem.STATUS_OPEN, LostItem.STATUS_MATCHED]


def _store(lost, found, score, breakdown):
    match, _ = LostFoundMatch.objects.update_or_create(
        lost_item=lost, found_item=found, defaults={"score": score, "breakdown": breakdown}
    )
    return match


def match_lost_item(lost: LostItem):
    """A new lost report: rank every open found item in the college and keep the best few above
    threshold. Only items that actually got a match are flagged 'possible match'."""
    candidates = FoundItem.objects.filter(college=lost.college, status__in=OPEN_STATES)
    kept = [(c, s, b) for c, s, b in matching.rank(lost, candidates, query_is_lost=True) if s >= MATCH_THRESHOLD][:MAX_SUGGESTIONS_PER_ITEM]
    for found, score, breakdown in kept:
        _store(lost, found, score, breakdown)
        _notify_pair(lost, found)
        if found.status == FoundItem.STATUS_OPEN:
            found.status = FoundItem.STATUS_MATCHED
            found.save(update_fields=["status"])
    if kept and lost.status == LostItem.STATUS_OPEN:
        lost.status = LostItem.STATUS_MATCHED
        lost.save(update_fields=["status"])


def match_found_item(found: FoundItem):
    candidates = LostItem.objects.filter(college=found.college, status__in=OPEN_STATES)
    kept = [(c, s, b) for c, s, b in matching.rank(found, candidates, query_is_lost=False) if s >= MATCH_THRESHOLD][:MAX_SUGGESTIONS_PER_ITEM]
    for lost, score, breakdown in kept:
        _store(lost, found, score, breakdown)
        _notify_pair(lost, found)
        if lost.status == LostItem.STATUS_OPEN:
            lost.status = LostItem.STATUS_MATCHED
            lost.save(update_fields=["status"])
    if kept and found.status == FoundItem.STATUS_OPEN:
        found.status = FoundItem.STATUS_MATCHED
        found.save(update_fields=["status"])


def create_claim(found_item: FoundItem, claimant, verification_answer: str, lost_item=None) -> ClaimRequest:
    if found_item.status in (FoundItem.STATUS_CLAIMED, FoundItem.STATUS_HANDED_OVER):
        raise ValidationError("This item has already been claimed.")
    if found_item.finder_id == claimant.id:
        raise ValidationError("You found this item yourself.")
    if ClaimRequest.objects.filter(found_item=found_item, claimant=claimant, status=ClaimRequest.STATUS_PENDING).exists():
        raise ValidationError("You already have a pending claim on this item.")
    claim = ClaimRequest.objects.create(
        found_item=found_item, claimant=claimant, verification_answer=verification_answer, lost_item=lost_item
    )
    notify(found_item.finder, "claim_update", f"New claim on “{found_item.item_name}”",
           "Someone says this is theirs. Review their proof before handing it over.", "/lost-found/claims", "high", f"claim-new:{claim.id}")
    return claim


def decide_claim(claim: ClaimRequest, reviewer, approve: bool, note: str = "") -> ClaimRequest:
    if reviewer.id != claim.found_item.finder_id and not reviewer.is_superuser:
        profile = getattr(reviewer, "profile", None)
        if not profile or profile.role.name != "admin":
            raise PermissionDenied("Only the finder (or an administrator) can decide on this claim.")

    if claim.status != ClaimRequest.STATUS_PENDING:
        raise ValidationError(f"This claim is already '{claim.status}'.")

    claim.status = ClaimRequest.STATUS_APPROVED if approve else ClaimRequest.STATUS_REJECTED
    claim.reviewed_by = reviewer
    claim.review_note = note
    claim.save(update_fields=["status", "reviewed_by", "review_note", "updated_at"])

    if approve:
        claim.found_item.status = FoundItem.STATUS_CLAIMED
        claim.found_item.save(update_fields=["status"])
        if claim.lost_item:
            claim.lost_item.status = LostItem.STATUS_CLAIMED
            claim.lost_item.save(update_fields=["status"])
    notify(claim.claimant, "claim_update", f"Your claim on “{claim.found_item.item_name}” was {'approved' if approve else 'rejected'}",
           note or ("Arrange the handover with the finder." if approve else ""), "/lost-found/claims", "high", f"claim-decision:{claim.id}")
    return claim


def complete_claim(claim: ClaimRequest, actor) -> ClaimRequest:
    if actor.id != claim.found_item.finder_id and not actor.is_superuser:
        raise PermissionDenied("Only the finder can confirm handover.")
    if claim.status != ClaimRequest.STATUS_APPROVED:
        raise ValidationError("Only an approved claim can be marked as handed over.")

    claim.status = ClaimRequest.STATUS_COMPLETED
    claim.save(update_fields=["status", "updated_at"])
    claim.found_item.status = FoundItem.STATUS_HANDED_OVER
    claim.found_item.save(update_fields=["status"])
    if claim.lost_item:
        claim.lost_item.status = LostItem.STATUS_CLOSED
        claim.lost_item.save(update_fields=["status"])
    notify(claim.claimant, "claim_update", f"Handover confirmed for “{claim.found_item.item_name}”", "Glad it found its way back to you.",
           "/lost-found/claims", "normal", f"claim-done:{claim.id}")
    return claim
