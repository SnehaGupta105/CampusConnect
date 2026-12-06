"""
Shared text-processing for the AI features.

These are classic information-retrieval / ML techniques running on your own
server (scikit-learn): TF-IDF vectors over words AND character n-grams (so
typos like "walet" still match "wallet"), cosine similarity, and a small
synonym map. No external API, no data leaves the server.
"""
import re

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from apps.accessbridge.recommender import STOPWORDS, _stem

SYNONYMS = {
    # lost & found
    "mobile": "phone", "cellphone": "phone", "smartphone": "phone", "iphone": "phone",
    "purse": "wallet", "billfold": "wallet", "earbuds": "earphones", "earbud": "earphones", "headphones": "earphones",
    "headset": "earphones", "airpods": "earphones", "backpack": "bag", "rucksack": "bag", "handbag": "bag",
    "flask": "bottle", "tumbler": "bottle", "spectacles": "glasses", "specs": "glasses", "eyeglasses": "glasses",
    "pendrive": "usb", "flashdrive": "usb", "umbrellas": "umbrella", "identity": "id",
    # campus issues
    "internet": "wifi", "broadband": "wifi", "restroom": "washroom", "toilet": "washroom", "toilets": "washroom",
    "bathroom": "washroom", "lavatory": "washroom", "loo": "washroom", "urinal": "washroom", "urinals": "washroom",
    "bulb": "light", "tubelight": "light", "lamp": "light", "ac": "cooler", "geyser": "heater",
    "garbage": "trash", "litter": "trash", "rubbish": "trash", "dustbin": "trash", "dustbins": "trash",
    "theft": "stolen", "stole": "stolen", "robbery": "stolen", "thief": "stolen",
    "almirah": "cupboard", "wardrobe": "cupboard", "cot": "bed", "bench": "chair", "benches": "chair",
}


def tokens(text: str) -> list:
    text = (text or "").lower().replace("wi-fi", "wifi").replace("wi fi", "wifi").replace("'", "").replace("’", "")
    out = []
    for t in re.findall(r"[a-z0-9]+", text):
        t = SYNONYMS.get(t, t)
        out.append(_stem(t))
    return out


def prep(text: str) -> str:
    return " ".join(t for t in tokens(text) if t not in STOPWORDS)


def similarity_scores(query: str, docs: list) -> list:
    """Cosine similarity (0..1) of `query` to each doc, averaging a word-level
    and a character-n-gram TF-IDF so both vocabulary and spelling variation count.
    IDF is learned from the docs themselves, so words that appear everywhere
    ("black", "near") count for little."""
    if not docs:
        return []
    q, d = prep(query), [prep(x) for x in docs]
    if not q or not any(d):
        return [0.0] * len(docs)
    corpus = d + [q]
    scores = []
    for kwargs in ({"ngram_range": (1, 2)}, {"analyzer": "char_wb", "ngram_range": (3, 5)}):
        try:
            m = TfidfVectorizer(sublinear_tf=True, **kwargs).fit_transform(corpus)
            scores.append(cosine_similarity(m[-1], m[:-1])[0])
        except ValueError:  # empty vocabulary
            scores.append([0.0] * len(docs))
    return [float((a + b) / 2) for a, b in zip(*scores)]


def search_scores(query: str, docs: list) -> list:
    """Like similarity_scores, but friendlier to SHORT queries against LONG documents, where cosine
    similarity is diluted by document length ("wallet" vs a 30-word description). Takes the better of
    (a) the TF-IDF similarity (handles typos) and (b) an average of that and the share of the query's
    words the document actually contains."""
    sims = similarity_scores(query, docs)
    q = set(prep(query).split())
    out = []
    for s, d in zip(sims, docs):
        coverage = len(q & set(prep(d).split())) / len(q) if q else 0.0
        out.append(max(s, 0.5 * s + 0.5 * coverage))
    return out
