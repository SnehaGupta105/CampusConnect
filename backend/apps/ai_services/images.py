"""
Photo similarity for Lost & Found — perceptual hashing, NOT object recognition.

Each photo gets a 64-bit "difference hash" (dHash: the pattern of light/dark
changes across a tiny greyscale version) plus a coarse hue/saturation histogram.
Two photos of the SAME picture (resized, re-compressed, brighter/darker) score
high; two different photos of the same *kind* of object taken at different angles
or backgrounds usually will not. So image evidence only ever ADDS to a match
score — a missing or dissimilar photo is never held against a candidate.
"""
from PIL import Image

HASH_W, HASH_H = 9, 8
HUE_BINS, SAT_BINS = 8, 2      # coloured pixels -> 16 hue/saturation buckets (brightness ignored)
NEUTRAL_BINS = 3               # greys/blacks/whites -> dark / mid / light
NEUTRAL_SAT = 48               # below this saturation a pixel is "neutral" (hue is meaningless)
# raw similarity below this is just noise between unrelated photos
NOISE_FLOOR = 0.60


def signature(file_obj):
    """(hash_hex, histogram) for an image file/field, or (None, None) if unreadable."""
    try:
        file_obj.seek(0)
        img = Image.open(file_obj)
        img.load()
    except Exception:
        return None, None
    grey = img.convert("L").resize((HASH_W, HASH_H), Image.LANCZOS)
    px = list(grey.getdata())
    bits = 0
    for r in range(HASH_H):
        for c in range(HASH_W - 1):
            bits = (bits << 1) | (1 if px[r * HASH_W + c] > px[r * HASH_W + c + 1] else 0)
    # Colour signature in HSV so a brighter/darker photo of the same thing still matches
    # (raw-RGB buckets shift wholesale with a small brightness change).
    hsv = list(img.convert("RGB").resize((64, 64), Image.LANCZOS).convert("HSV").getdata())
    hist = [0.0] * (HUE_BINS * SAT_BINS + NEUTRAL_BINS)
    for h, sat, v in hsv:
        if sat < NEUTRAL_SAT:
            hist[HUE_BINS * SAT_BINS + min(NEUTRAL_BINS - 1, v * NEUTRAL_BINS // 256)] += 1
        else:
            hist[(h * HUE_BINS // 256) * SAT_BINS + (1 if sat >= 150 else 0)] += 1
    total = float(len(hsv))
    return f"{bits:016x}", [round(v / total, 4) for v in hist]


def raw_similarity(hash_a, hist_a, hash_b, hist_b):
    """0..1 blend of hash agreement and colour overlap, or None if either photo has no signature."""
    if not (hash_a and hash_b and hist_a and hist_b):
        return None
    hamming = bin(int(hash_a, 16) ^ int(hash_b, 16)).count("1")
    s_hash = 1 - hamming / 64
    s_hist = sum(min(a, b) for a, b in zip(hist_a, hist_b))
    return 0.6 * s_hash + 0.4 * s_hist


def evidence(raw):
    """Map raw similarity to 0..1 'how much does this photo evidence help' (0 for noise)."""
    if raw is None:
        return 0.0
    return max(0.0, (raw - NOISE_FLOOR) / (1 - NOISE_FLOOR))


def attach_signature(instance):
    """Compute and store the signature for an item that was just saved with an image."""
    if not getattr(instance, "image", None):
        return
    try:
        instance.image.open("rb")
        h, hist = signature(instance.image)
    finally:
        try:
            instance.image.close()
        except Exception:
            pass
    if h:
        type(instance).objects.filter(pk=instance.pk).update(image_hash=h, image_hist=hist)
        instance.image_hash, instance.image_hist = h, hist
