"""
Smart complaint categorisation.

  text  ->  category, location, building/room, priority  (+ confidence, reasons)

How it works (all on this server):
  1. A TF-IDF + logistic-regression model, trained on built-in seed examples
     PLUS this college's own past complaints (so it learns your wording).
  2. Keyword rules vote alongside the model (they pin down obvious cases such
     as "no water", and cover words the model has never seen).
  3. Location and priority come from transparent rules; every priority call
     lists its reasons so a human can see why.
It is a suggestion engine — nothing is applied without the user's say-so.
"""
import re
import threading
import time

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import FeatureUnion, make_pipeline

from apps.campuses.models import Hostel
from apps.complaints.models import Complaint
from .complaint_data import SEED
from .text import prep, tokens

CATEGORY_LABELS = dict(Complaint.CATEGORY_CHOICES)
LOW_CONFIDENCE = 0.40
MODEL_TTL_SECONDS = 600
LEARNED_WEIGHT = 2.0          # a real complaint counts double a seed example
MAX_LEARNED = 3000

# --- keyword rules (stemmed/normalised tokens; multi-word = phrase) ----------------
RULES = {
    "electricity": {"electricity": 3, "power": 2, "light": 2, "fan": 2, "socket": 2, "switch": 2, "spark": 3, "short": 1,
                    "circuit": 2, "wire": 2, "shock": 3, "inverter": 2, "voltage": 2, "cooler": 2, "heater": 2},
    "water": {"water": 3, "tap": 2, "leak": 2, "drip": 2, "dripping": 2, "pipe": 2, "tank": 2, "supply": 1, "plumbing": 3,
              "ro": 1, "purifier": 2, "overflow": 1},
    "wifi": {"wifi": 4, "network": 2, "router": 3, "lan": 2, "signal": 1, "connect": 1, "online": 1, "bandwidth": 3},
    "classroom": {"projector": 3, "whiteboard": 3, "smartboard": 3, "smart board": 3, "classroom": 2, "lecture": 2, "microphone": 3,
                  "speaker": 2, "podium": 3, "seminar": 2, "auditorium": 2, "hdmi": 3, "screen": 1},
    "washroom": {"washroom": 3, "flush": 3, "soap": 2, "handwash": 3, "drain": 2, "clogged": 2, "blocked": 1, "smell": 1, "shower": 2},
    "furniture": {"chair": 3, "desk": 3, "table": 2, "cupboard": 3, "bed": 2, "mattress": 3, "shelf": 2, "drawer": 3, "locker": 2, "furniture": 3},
    "cleanliness": {"trash": 3, "dirty": 2, "clean": 2, "sweep": 2, "cockroach": 3, "rat": 2, "pest": 3, "mosquito": 2, "dust": 2, "smell": 1, "stagnant": 2},
    "security": {"stolen": 4, "guard": 3, "cctv": 3, "suspicious": 3, "unsafe": 3, "harassment": 4, "ragging": 4, "fight": 3, "outsider": 3, "intruder": 3, "gate": 1},
    "hostel_maintenance": {"hostel": 1, "window": 2, "door": 2, "lock": 1, "ceiling": 2, "paint": 2, "crack": 2, "railing": 2, "balcony": 2, "roof": 2, "tile": 2},
}
_COMPILED = {c: [(tokens(k), w) for k, w in kws.items()] for c, kws in RULES.items()}


def _has(seq, phrase):
    n = len(phrase)
    return n and any(seq[i:i + n] == phrase for i in range(len(seq) - n + 1))


def _rule_distribution(toks):
    raw = {}
    for cat, kws in _COMPILED.items():
        s = sum(w for phrase, w in kws if _has(toks, phrase))
        if s:
            raw[cat] = s
    total = sum(raw.values())
    return {c: v / total for c, v in raw.items()} if total else {}


# --- model, cached per college ------------------------------------------------------
_lock = threading.Lock()
_MODELS = {}   # college_id -> (complaint_count, trained_at, pipeline, n_learned)


def _learned_examples(college):
    qs = (Complaint.objects.filter(college=college, used_ai_suggestion=False)
          .exclude(category="other").order_by("-created_at").values_list("title", "description", "category")[:MAX_LEARNED])
    return [(f"{t} {d}", c) for t, d, c in qs]


def _train(college):
    seed = [(t, c) for c, texts in SEED.items() for t in texts]
    learned = _learned_examples(college) if college else []
    texts = [prep(t) for t, _ in seed + learned]
    labels = [c for _, c in seed + learned]
    weights = [1.0] * len(seed) + [LEARNED_WEIGHT] * len(learned)
    model = make_pipeline(
        FeatureUnion([
            ("word", TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True)),
            ("char", TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), sublinear_tf=True)),
        ]),
        LogisticRegression(C=20, max_iter=2000, class_weight="balanced", random_state=0),
    )
    model.fit(texts, labels, logisticregression__sample_weight=weights)
    return model, len(learned)


def _get_model(college):
    key = college.id if college else None
    count = Complaint.objects.filter(college=college).count() if college else 0
    now = time.time()
    with _lock:
        cached = _MODELS.get(key)
        if cached and cached[0] == count and now - cached[1] < MODEL_TTL_SECONDS:
            return cached[2], cached[3]
        model, n_learned = _train(college)
        _MODELS[key] = (count, now, model, n_learned)
        return model, n_learned


def _vocabulary_coverage(model, text):
    vocab = model.named_steps["featureunion"].transformer_list[0][1].vocabulary_
    words = [w for w in prep(text).split() if w.isalpha() and len(w) >= 3]
    return sum(w in vocab for w in words) / len(words) if words else 0.0


def clear_cache():
    with _lock:
        _MODELS.clear()


# --- location ---------------------------------------------------------------------
LOCATIONS = [
    ("Hostel", ["hostel"]), ("Mess / Canteen", ["mess", "canteen", "cafeteria", "dining"]), ("Library", ["library"]),
    ("Lab", ["lab", "laboratory"]), ("Classroom", ["classroom", "lecture hall", "seminar hall", "class room"]),
    ("Auditorium", ["auditorium"]), ("Sports area", ["ground", "playground", "gym", "court", "stadium"]),
    ("Parking", ["parking"]), ("Main gate", ["gate"]), ("Admin block", ["admin block", "office"]),
]


def _extract_location(text, hostels):
    low = text.lower()
    location = next((label for label, words in LOCATIONS if any(re.search(rf"\b{re.escape(w)}", low) for w in words)), None)
    building = next((h.name for h in sorted(hostels, key=lambda h: -len(h.name)) if h.name.lower() in low), None)
    if building:
        location = location or "Hostel"
    if not building:
        m = re.search(r"\b(?:block|building|wing)\s+([a-z0-9]{1,3})\b", low)
        if m:
            building = f"Block {m.group(1).upper()}"
    room = None
    # "room 12", "lab 3", "hall 2" and also "classroom 204" (where \b doesn't fall before "room")
    m = re.search(r"(?:\b(?:room|rm|lab|hall)|classroom)\s*(?:no\.?|number|#)?\s*(\d{1,4}[a-z]?)\b", low)
    if m:
        room = m.group(1).upper()
    return location, building, room


# --- priority ---------------------------------------------------------------------
BASE_PRIORITY = {"electricity": "high", "water": "high", "security": "high", "washroom": "medium", "wifi": "medium",
                 "classroom": "medium", "hostel_maintenance": "medium", "other": "medium", "cleanliness": "low", "furniture": "low"}
LEVELS = ["low", "medium", "high", "urgent"]
URGENT = [r"\bfire\b", r"\bspark", r"short circuit", r"\bshock", r"electrocut", r"\bflood", r"gas leak", r"\bsmoke\b",
          r"\bsnake\b", r"\bassault", r"\bharass", r"\bragging\b", r"\bunsafe\b", r"\bemergency\b", r"\binjur", r"exposed wire",
          r"\bdangerous\b", r"\bfight", r"\bstolen\b|\bstole\b|\btheft\b"]
HIGH = [r"\bcockroach", r"\brats?\b", r"\bworms?\b", r"food poisoning", r"\bbed ?bugs?\b",
        r"\bno (?:water|electricity|power|light)", r"power cut", r"\bblackout\b", r"not working at all", r"since (?:yesterday|morning|last night|\d+ days?)",
        r"for (?:two|three|four|five|\d+) days", r"\boverflow", r"\bsewage\b", r"\burgent", r"\basap\b", r"\bimmediately\b", r"\bexams?\b",
        r"\b(?:whole|entire) (?:floor|block|hostel|building)\b", r"\ball (?:rooms|students|floors)\b", r"\bblocked\b"]
LOW = [r"\bminor\b", r"\bsmall\b", r"\bslightly\b", r"\bno rush\b", r"\bwhenever\b", r"\bcosmetic\b", r"\bscratch", r"\bsuggest"]


def _priority(low_text, category):
    level = LEVELS.index(BASE_PRIORITY.get(category, "medium"))
    reasons = [f"{CATEGORY_LABELS.get(category, 'This kind of issue')} issues are usually {LEVELS[level]} priority"]
    if any(re.search(p, low_text) for p in URGENT):
        hit = next(re.search(p, low_text).group(0) for p in URGENT if re.search(p, low_text))
        return "urgent", [f"Safety wording (“{hit.strip()}”) — treated as urgent"]
    hits = [re.search(p, low_text).group(0).strip() for p in HIGH if re.search(p, low_text)]
    if hits:
        level = min(len(LEVELS) - 1, max(level, 2) + (1 if len(hits) >= 3 else 0))
        reasons.append("Raised because of: " + ", ".join(f"“{h}”" for h in hits[:3]))
    lows = [re.search(p, low_text).group(0).strip() for p in LOW if re.search(p, low_text)]
    if lows and not hits:
        level = max(0, level - 1)
        reasons.append("Lowered because it sounds minor: " + ", ".join(f"“{h}”" for h in lows[:2]))
    return LEVELS[level], reasons


# --- public API -------------------------------------------------------------------
def classify(text: str, college=None) -> dict:
    text = (text or "").strip()
    toks = tokens(text)
    model, n_learned = _get_model(college)
    probs = dict(zip(model.classes_, model.predict_proba([prep(text)])[0]))
    coverage = _vocabulary_coverage(model, text)
    rules = _rule_distribution(toks)
    blended = {c: (0.6 * p + 0.4 * rules.get(c, 0.0)) if rules else p for c, p in probs.items()}
    ranked = sorted(blended.items(), key=lambda kv: kv[1], reverse=True)
    best, conf = ranked[0]
    # A linear model is happy to be confidently wrong about words it has never seen, so unless the
    # keyword rules independently back its answer, scale confidence by the share of the sentence's
    # content words that appear in its training vocabulary.
    if not rules.get(best):
        conf = conf * (0.4 + 0.6 * coverage)
    low_conf = conf < LOW_CONFIDENCE
    if low_conf:
        best = "other"

    hostels = list(Hostel.objects.filter(college=college)) if college else []
    location, building, room = _extract_location(text, hostels)
    priority, reasons = _priority(text.lower(), best)
    return {
        "category": best, "category_label": CATEGORY_LABELS.get(best, best),
        "confidence": round(float(conf), 3), "low_confidence": low_conf,
        "alternatives": [{"category": c, "label": CATEGORY_LABELS.get(c, c), "probability": round(float(p), 3)}
                         for c, p in ranked[:3] if c != best and p >= 0.08],
        "location": location, "building": building, "room": room,
        "priority": priority, "reasons": reasons,
        "model": {"type": "tfidf-logistic-regression + keyword rules", "learned_from_college_complaints": n_learned,
                  "known_word_share": round(coverage, 2)},
    }
