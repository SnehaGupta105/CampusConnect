"""
Lost & Found matching.

For a new item we score every open item of the opposite kind in the same
college on several signals, and keep a human-readable breakdown so people can
see WHY two reports were paired:

  text      TF-IDF similarity of name + description (typo- and synonym-tolerant)
  category  same category (half credit if either is 'other')
  location  trigram + word overlap of where it was lost/found
  time      found shortly after lost scores high; found long before lost is penalised
  colour    a shared colour is a plus; clashing colours (black vs brown) lower the score
  image     optional bonus from photo similarity (see images.py)
"""
import math
import re

from . import images
from .text import similarity_scores, tokens

# Text/category/location/time sum to 0.85 so a perfect text-only match is 0.85 and a matching photo
# can lift it to 1.0 — otherwise photo evidence could never separate two otherwise-perfect candidates.
W_TEXT, W_CATEGORY, W_LOCATION, W_TIME = 0.38, 0.17, 0.17, 0.13
IMAGE_BONUS = 0.15
THRESHOLD = 0.35
TIME_HALF_LIFE_DAYS = 3.0
CLOCK_FUZZ_HOURS = 24  # found slightly BEFORE the loss time can just be sloppy clocks
COLOUR_CLASH_FACTOR = 0.75
FOUND_BEFORE_LOST_FACTOR = 0.4

COLOUR_WORDS = {"black", "white", "red", "blue", "green", "yellow", "brown", "grey", "silver", "gold", "pink", "orange",
                "purple", "maroon", "beige", "cream", "tan"}
COLOUR_ALIASES = {"gray": "grey", "navy": "blue", "golden": "gold", "violet": "purple", "khaki": "beige"}


def item_text(item):
    return f"{item.item_name} {item.item_name} {item.description}"


def _trigrams(s):
    s = f"  {re.sub(r'[^a-z0-9 ]', '', s.lower())}  "
    return {s[i:i + 3] for i in range(len(s) - 2)}


def location_similarity(a, b):
    a, b = (a or "").strip(), (b or "").strip()
    if not a or not b:
        return 0.0
    ta, tb = _trigrams(a), _trigrams(b)
    jaccard = len(ta & tb) / len(ta | tb) if ta | tb else 0.0
    wa, wb = set(tokens(a)), set(tokens(b))
    overlap = len(wa & wb) / min(len(wa), len(wb)) if wa and wb else 0.0   # "library" within "central library"
    return max(jaccard, overlap)


def category_similarity(a, b):
    if a == b:
        return 1.0
    return 0.5 if "other" in (a, b) else 0.0


def time_similarity(lost_at, found_at):
    hours = (found_at - lost_at).total_seconds() / 3600
    if hours < -CLOCK_FUZZ_HOURS:
        return 0.0                      # found before it was even lost
    days = max(0.0, hours) / 24
    return math.exp(-math.log(2) * days / TIME_HALF_LIFE_DAYS)


def colours(text):
    words = re.findall(r"[a-z]+", (text or "").lower())
    return {COLOUR_ALIASES.get(w, w) for w in words} & COLOUR_WORDS


def colour_relation(a_text, b_text):
    """'same' if they share a colour, 'different' if both name colours but none in common, else None.
    Text similarity can't tell 'black wallet' from 'brown wallet', but a person would."""
    a, b = colours(a_text), colours(b_text)
    if not a or not b:
        return None
    return "same" if a & b else "different"


def _reasons(b, hours_after):
    out = []
    if b["category"] == 1.0:
        out.append("Same category")
    if b["text"] >= 0.45:
        out.append(f"Similar description ({round(b['text'] * 100)}%)")
    if b["location"] >= 0.5:
        out.append("Same place")
    if b["time"] >= 0.6 and hours_after is not None and hours_after >= -CLOCK_FUZZ_HOURS:
        out.append("Found soon after it was lost")
    if b["image"] and b["image"] > 0:
        out.append("Photos look alike")
    if b.get("colour") == "same":
        out.append("Same colour")
    return out


def rank(query_item, candidates, query_is_lost: bool):
    """Return [(candidate, score, breakdown)] best first, for ALL candidates (caller applies THRESHOLD)."""
    candidates = list(candidates)
    if not candidates:
        return []
    text_scores = similarity_scores(item_text(query_item), [item_text(c) for c in candidates])
    out = []
    for cand, t in zip(candidates, text_scores):
        lost, found = (query_item, cand) if query_is_lost else (cand, query_item)
        cat = category_similarity(lost.category, found.category)
        loc = location_similarity(lost.location, found.location)
        tm = time_similarity(lost.lost_at, found.found_at)
        raw = images.raw_similarity(lost.image_hash, lost.image_hist, found.image_hash, found.image_hist)
        img = images.evidence(raw)
        score = min(1.0, W_TEXT * t + W_CATEGORY * cat + W_LOCATION * loc + W_TIME * tm + IMAGE_BONUS * img)
        hours_after = (found.found_at - lost.lost_at).total_seconds() / 3600
        colour = colour_relation(f"{lost.item_name} {lost.description}", f"{found.item_name} {found.description}")
        warnings = []
        if colour == "different":
            score *= COLOUR_CLASH_FACTOR
            warnings.append("Different colour mentioned")
        if hours_after < -CLOCK_FUZZ_HOURS:
            score *= FOUND_BEFORE_LOST_FACTOR   # reported found long before it was lost: unlikely the same item
            warnings.append("Found before it was lost")
        breakdown = {"text": round(t, 3), "category": cat, "location": round(loc, 3), "time": round(tm, 3),
                     "image": round(img, 3) if raw is not None else None, "colour": colour}
        breakdown["reasons"] = _reasons({**breakdown, "image": img}, hours_after)
        breakdown["warnings"] = warnings
        out.append((cand, round(score, 3), breakdown))
    return sorted(out, key=lambda r: r[1], reverse=True)
