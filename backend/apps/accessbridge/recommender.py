"""
AccessBridge routing engine (Phase 5).

Turns a plain-language problem ("I am having a problem paying my semester
fee") into concrete next steps inside CampusConnect.

This is deliberately a transparent, rule-based matcher — weighted keywords per
route, light stemming, and token overlap for FAQs/directory — NOT a trained
model. Every suggestion reports which words matched so users (and you) can see
why it was suggested. Phase 7 (AI features) can replace `_score_routes` with
embeddings without changing the API contract (`suggest()` -> same dict shape).

Privacy: queries are never stored or logged by this module.
"""
import re
from dataclasses import dataclass, field

from django.conf import settings

from .models import FAQ, DirectoryEntry

STOPWORDS = {
    "a", "an", "the", "i", "me", "my", "mine", "we", "our", "you", "your", "is", "am", "are", "was", "be", "been",
    "to", "of", "for", "in", "on", "at", "and", "or", "but", "so", "with", "about", "from", "have", "has", "having",
    "had", "do", "does", "can", "could", "would", "should", "will", "how", "what", "where", "when", "who", "why",
    "it", "its", "this", "that", "there", "some", "someone", "anyone", "please", "help", "need", "want", "like",
    "get", "getting", "problem", "issue", "not", "no", "im", "ive", "dont", "cant", "talk", "speak", "know",
}

CRISIS_PHRASES = [
    "kill myself", "end my life", "suicide", "suicidal", "self harm", "selfharm", "hurt myself",
    "want to die", "dont want to live", "do not want to live", "better off dead", "end it all",
]


def _stem(word: str) -> str:
    if len(word) > 5 and word.endswith("ies"):
        return word[:-3] + "y"
    if len(word) > 5 and word.endswith("ing"):
        return word[:-3]
    if len(word) > 4 and word.endswith("ed"):
        return word[:-2]
    if len(word) > 3 and word.endswith("s") and not word.endswith("ss"):
        return word[:-1]
    return word


def normalize(text: str) -> list:
    text = (text or "").lower().replace("'", "").replace("’", "")
    return [_stem(t) for t in re.findall(r"[a-z0-9]+", text)]


def _phrase_in(tokens: list, phrase_tokens: list) -> bool:
    n = len(phrase_tokens)
    return any(tokens[i:i + n] == phrase_tokens for i in range(len(tokens) - n + 1))


@dataclass
class Route:
    id: str
    title: str
    summary: str
    keywords: dict
    build: callable = None
    _compiled: list = field(default_factory=list)

    def __post_init__(self):
        self._compiled = [(normalize(k), w, k) for k, w in self.keywords.items()]


# ----------------------------------------------------------------- route builders
def _step(label, path):
    return {"label": label, "path": path}


def _fees(tokens):
    return [_step("Account Office", "/queue"), _step("Digital Queue", "/queue"),
            _step("Fee Support", "/accessbridge?tab=support&category=fees")], "/queue"


DONATION_CATEGORY_WORDS = {
    "books": {"book", "textbook", "note", "notebook"},
    "clothes": {"clothe", "cloth", "shirt", "jacket", "uniform"},
    "electronics": {"laptop", "charger", "calculator"},
    "furniture": {"chair", "desk", "furniture"},
    "stationery": {"stationery", "pen"},
}
DONATION_LABELS = {"books": "Books", "clothes": "Clothes", "electronics": "Electronics",
                   "furniture": "Furniture", "stationery": "Stationery"}


def _donations(tokens):
    for cat, words in DONATION_CATEGORY_WORDS.items():
        if words & set(tokens):
            return ([_step("Donation Hub", "/donations"),
                     _step(f"Available {DONATION_LABELS[cat]}", f"/donations?category={cat}")],
                    f"/donations?category={cat}")
    return [_step("Donation Hub", "/donations")], "/donations"


MAINTENANCE_CATEGORIES = [
    ({"hostel"}, "hostel_maintenance", "Hostel Maintenance"),
    ({"water", "tap", "leak", "plumbing"}, "water", "Water"),
    ({"wifi", "internet"}, "wifi", "Wi-Fi"),
    ({"electricity", "power", "fan", "light"}, "electricity", "Electricity"),
    ({"washroom", "toilet", "bathroom"}, "washroom", "Washroom"),
    ({"clean", "dirty"}, "cleanliness", "Cleanliness"),
    ({"classroom", "projector"}, "classroom", "Classroom"),
    ({"chair", "desk", "furniture", "broken"}, "furniture", "Furniture"),
    ({"security"}, "security", "Security"),
]


def _maintenance(tokens):
    ts = set(tokens)
    if "wi" in ts and "fi" in ts:
        ts.add("wifi")
    for words, cat, label in MAINTENANCE_CATEGORIES:
        if words & ts:
            return ([_step("CampusFix", "/campus-fix"), _step(label, f"/campus-fix/new?category={cat}")],
                    f"/campus-fix/new?category={cat}")
    return [_step("CampusFix", "/campus-fix"), _step("Report an issue", "/campus-fix/new")], "/campus-fix/new"


def _lost(tokens):
    return [_step("ReConnect", "/lost-found"), _step("Report a lost item", "/lost-found/report-lost")], "/lost-found/report-lost"


def _found(tokens):
    return [_step("ReConnect", "/lost-found"), _step("Report a found item", "/lost-found/report-found")], "/lost-found/report-found"


def _blood(tokens):
    if {"donate", "donor", "volunteer"} & set(tokens):
        return [_step("Blood Connect", "/blood"), _step("Register as a donor", "/blood")], "/blood"
    return [_step("Blood Connect", "/blood"), _step("Request blood", "/blood/new")], "/blood/new"


def _food(tokens):
    return [_step("MealShare", "/mealshare"), _step("Available food", "/mealshare")], "/mealshare"


def _queue(tokens):
    return [_step("Digital Queue", "/queue"), _step("Take a token", "/queue")], "/queue"


def _support(office, queue, category):
    def build(tokens):
        steps = [_step(office, "/queue")] if queue else [_step(office, f"/accessbridge?tab=support&category={category}")]
        steps.append(_step("Send a support request", f"/accessbridge?tab=support&category={category}"))
        return steps, ("/queue" if queue else f"/accessbridge?tab=support&category={category}")
    return build


def _wellbeing(tokens):
    return ([_step("Confidential support", "/accessbridge?tab=support&category=wellbeing&anonymous=1"),
             _step("Anonymous option available", "/accessbridge?tab=support&category=wellbeing&anonymous=1")],
            "/accessbridge?tab=support&category=wellbeing&anonymous=1")


ROUTES = [
    Route("fees", "Fee or payment help", "The Account Office handles fees, receipts and scholarships.",
          {"fee": 3, "tuition": 3, "payment": 2, "pay": 2, "scholarship": 3, "refund": 2, "receipt": 2,
           "dues": 2, "challan": 2, "semester": 1}, _fees),
    Route("resources", "Find or share useful items", "Students share books, clothes, electronics and more.",
          {"book": 3, "textbook": 3, "notes": 1, "notebook": 2, "clothes": 3, "shirt": 2, "jacket": 2, "uniform": 2,
           "laptop": 2, "charger": 2, "calculator": 2, "furniture": 2, "chair": 2, "desk": 2, "stationery": 3,
           "donate": 3, "donation": 3}, _donations),
    Route("maintenance", "Report a campus issue", "Maintenance staff track and fix reported issues.",
          {"water": 3, "electricity": 3, "power": 2, "wifi": 3, "wi fi": 3, "internet": 3, "fan": 2, "light": 2,
           "tap": 2, "leak": 3, "plumbing": 3, "broken": 3, "repair": 3, "not working": 3, "washroom": 3,
           "toilet": 3, "bathroom": 3, "dirty": 2, "projector": 2, "classroom": 1, "security": 2, "supply": 1}, _maintenance),
    Route("lost", "Recover a lost item", "ReConnect matches lost reports with found items.",
          {"lost": 3, "missing": 2, "misplaced": 3, "wallet": 2, "id card": 2, "keys": 2, "forgot": 1}, _lost),
    Route("found", "Return a found item", "Report what you found so the owner can claim it.",
          {"found": 3, "picked up": 3, "belongs to": 2}, _found),
    Route("blood", "Blood request or donation", "Blood Connect links campus donors with requests, privately.",
          {"blood": 4, "transfusion": 3, "platelet": 3, "plasma": 2}, _blood),
    Route("food", "Food support", "MealShare redirects surplus campus food to students.",
          {"hungry": 4, "starving": 4, "food": 2, "meal": 2, "eat": 2, "lunch": 1, "dinner": 1, "breakfast": 1}, _food),
    Route("queue", "Skip the line", "Take a virtual token instead of standing in a queue.",
          {"queue": 3, "token": 3, "wait": 2, "line": 1, "crowd": 1}, _queue),
    Route("placement", "Placement & careers", "The T&P Cell runs drives, internships and career support.",
          {"placement": 4, "internship": 3, "job": 2, "resume": 2, "recruit": 3, "interview": 3, "company": 2,
           "t p cell": 3, "campus drive": 3}, _support("T&P Cell", True, "placement")),
    Route("hostel", "Hostel help", "The Hostel Office handles rooms, leave and rules.",
          {"hostel": 2, "room": 2, "warden": 3, "allotment": 3, "outing": 3, "curfew": 3, "roommate": 3, "leave": 1},
          _support("Hostel Office", True, "hostel")),
    Route("mess", "Mess feedback", "Share feedback or a complaint about mess food and service.",
          {"mess": 3, "menu": 2, "canteen": 1, "food quality": 3, "stale": 2, "hygiene": 2},
          _support("Mess feedback", False, "mess")),
    Route("academic", "Academic help", "Your department office handles attendance, exams and records.",
          {"attendance": 3, "exam": 3, "marks": 3, "syllabus": 3, "timetable": 3, "assignment": 2, "backlog": 3,
           "result": 2, "certificate": 2, "faculty": 1}, _support("Department Office", True, "academic")),
    Route("wellbeing", "Confidential support", "Talk to someone you trust — anonymously if you prefer.",
          {"stress": 3, "anxious": 3, "anxiety": 3, "depressed": 4, "depression": 4, "counselling": 4, "counseling": 4,
           "lonely": 3, "harassment": 4, "harassed": 4, "ragging": 4, "bullied": 4, "bullying": 4, "unsafe": 3,
           "abuse": 4, "discrimination": 4, "threat": 3, "mental health": 4, "panic": 3, "overwhelmed": 3,
           "homesick": 2}, _wellbeing),
]
ROUTES_BY_ID = {r.id: r for r in ROUTES}

MIN_ROUTE_SCORE = 2
MAX_ROUTES = 3
SEMANTIC_MIN = 0.30      # similarity below this is noise
SEMANTIC_WEIGHT = 6      # a perfect paraphrase is worth about as much as two strong keywords

# Example sentences per route. Phase 7 adds a semantic layer: the query is compared (TF-IDF over
# words + character n-grams) with these, so paraphrases that share no keyword still route correctly.
EXAMPLES = {
    "fees": ["I can't afford my tuition installment this semester", "my college dues are pending and I need more time to pay",
             "how do I get a refund for my hostel deposit", "scholarship money has not reached my account"],
    "resources": ["looking for second hand textbooks", "does anyone have a spare calculator", "I want to give away my old clothes", "need a cheap study table"],
    "maintenance": ["the ceiling fan stopped turning", "there is a leaking pipe in the corridor", "no internet connection in my room", "the lights in the classroom do not turn on"],
    "lost": ["I can't find my wallet anywhere", "left my phone behind in the library", "someone may have taken my bag"],
    "found": ["I picked up a set of keys outside the lab", "found an ID card lying on the ground"],
    "blood": ["my friend needs a blood donor urgently", "where can I donate blood on campus"],
    "food": ["I haven't eaten since morning and have no money", "is there any leftover food anywhere"],
    "queue": ["how long will I have to wait at the office", "I don't want to stand in line for hours"],
    "placement": ["how do I prepare for company interviews", "when will recruiters visit the campus"],
    "hostel": ["I want to change my hostel room", "can I go home for the weekend from the hostel"],
    "mess": ["the food in the mess is terrible", "the dal has been undercooked all week"],
    "academic": ["my attendance is below the limit", "when are the end semester results declared"],
    "wellbeing": ["I feel very low and can't focus", "someone keeps bothering me and I feel unsafe", "I need someone to talk to"],
}


def _semantic_scores(query):
    from apps.ai_services.text import similarity_scores  # imported lazily: text.py imports this module
    docs, owner = [], []
    for rid, phrases in EXAMPLES.items():
        for p in phrases:
            docs.append(p)
            owner.append(rid)
    best = {}
    for rid, sim in zip(owner, similarity_scores(query, docs)):
        best[rid] = max(best.get(rid, 0.0), sim)
    return best


def _confidence(score):
    return "high" if score >= 5 else "medium" if score >= 3 else "low"


def _score_routes(tokens: list, query: str = "") -> list:
    results = []
    semantic = _semantic_scores(query) if query else {}
    for route in ROUTES:
        score, matched = 0, []
        for kw_tokens, weight, raw in route._compiled:
            if kw_tokens and (_phrase_in(tokens, kw_tokens) if len(kw_tokens) > 1 else kw_tokens[0] in tokens):
                score += weight
                matched.append(raw)
        sim = semantic.get(route.id, 0.0)
        bonus = round(SEMANTIC_WEIGHT * sim) if sim >= SEMANTIC_MIN else 0
        score += bonus
        if score >= MIN_ROUTE_SCORE:
            steps, path = route.build(tokens)
            results.append({
                "id": route.id, "title": route.title, "summary": route.summary,
                "steps": steps, "path": path, "score": score,
                "confidence": _confidence(score), "matched_terms": matched, "semantic_bonus": bonus,
            })
    return sorted(results, key=lambda r: r["score"], reverse=True)[:MAX_ROUTES]


def is_crisis(text: str) -> bool:
    flat = " ".join(re.findall(r"[a-z]+", (text or "").lower().replace("'", "").replace("’", "")))
    return any(p in flat for p in CRISIS_PHRASES)


def _overlap_rank(query_tokens: set, items, text_of, limit=3):
    ranked = []
    for item in items:
        doc = set(normalize(text_of(item))) - STOPWORDS
        hits = query_tokens & doc
        if hits:
            ranked.append((len(hits), item))
    ranked.sort(key=lambda p: p[0], reverse=True)
    return [item for _score, item in ranked[:limit]]


def suggest(query: str, college) -> dict:
    tokens = normalize(query)
    content = {t for t in tokens if t not in STOPWORDS and len(t) > 2}

    routes = _score_routes(tokens, query)
    safety_notice = None
    if is_crisis(query):
        safety_notice = settings.ACCESSBRIDGE_CRISIS_MESSAGE
        wellbeing = ROUTES_BY_ID["wellbeing"]
        steps, path = wellbeing.build(tokens)
        routes = [{"id": "wellbeing", "title": wellbeing.title, "summary": wellbeing.summary, "steps": steps,
                   "path": path, "score": 99, "confidence": "high", "matched_terms": []}] + \
                 [r for r in routes if r["id"] != "wellbeing"][:MAX_ROUTES - 1]

    if not routes:
        routes = [{
            "id": "general", "title": "Not sure where to go?",
            "summary": "Send a support request and the right office will pick it up.",
            "steps": [_step("Support request", "/accessbridge?tab=support")],
            "path": "/accessbridge?tab=support", "score": 0, "confidence": "low", "matched_terms": [],
        }]

    faqs = _overlap_rank(content, FAQ.objects.filter(college=college, is_active=True), lambda f: f"{f.question} {f.answer}")
    directory = _overlap_rank(
        content, DirectoryEntry.objects.filter(college=college, is_active=True), lambda d: f"{d.name} {d.description}"
    )
    return {"suggestions": routes, "faqs": faqs, "directory": directory, "safety_notice": safety_notice}
