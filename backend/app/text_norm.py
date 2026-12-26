"""Uzbek text normalization: copied unchanged from notebook Cells 3 and 9.

STT labels, the FAQ index and the TTS input all depend on this exact behaviour, so change it
only together with the notebook.
"""
import re
import unicodedata

from uztextnorm import UzbekTextNormalizer

# Canonical form used for training labels AND for WER/CER:
#   lowercase Latin, numbers as words, no punctuation, and one ASCII apostrophe (')
#   for oʻ, gʻ and the tutuq belgisi (maʼno). Use to_display() for proper typography.
_uz_normalizer = UzbekTextNormalizer(to_lower=True, transliterate_cyrillic=True, script="legacy")

_APOSTROPHES = re.compile(r"[ʻʼ‘’‛`´ʹ′＇]")
_NEW_ALPHABET = str.maketrans(
    {"ö": "o'", "ğ": "g'", "ş": "sh", "ç": "ch", "Ö": "O'", "Ğ": "G'", "Ş": "Sh", "Ç": "Ch"}
)
_CLOCK_TIME = re.compile(r"\b([01]?\d|2[0-3]):([0-5]\d)\b")


def expand_text(text: str) -> str:
    """Lowercase Latin with numbers spelled out; punctuation is kept (TTS needs it for pauses)."""
    text = unicodedata.normalize("NFC", text or "").translate(_NEW_ALPHABET)
    text = _APOSTROPHES.sub("'", text)
    # 14:30 -> "14 30"; otherwise the normalizer reads it as a ratio.
    text = _CLOCK_TIME.sub(lambda m: m[1] if m[2] == "00" else f"{m[1]} {int(m[2])}", text)
    return _APOSTROPHES.sub("'", _uz_normalizer(text))


def normalize_text(text: str) -> str:
    """Canonical form for STT labels, predictions and metrics."""
    text = unicodedata.normalize("NFKD", expand_text(text).lower())
    text = "".join(ch for ch in text if not unicodedata.combining(ch))  # é -> e
    text = re.sub(r"[^a-z' ]+", " ", text)
    text = re.sub(r"'+", "'", text)
    # Drop apostrophes used as quotes: 'so'z' -> so'z, but keep tog' and bo'.
    text = re.sub(r"(?<![a-z])'|(?<![og])'(?![a-z])", "", text)
    return " ".join(text.split())


def to_display(text: str) -> str:
    """Official typography: oʻ / gʻ (U+02BB) and tutuq belgisi ʼ (U+02BC)."""
    return re.sub(r"(?<=[oOgG])'", "ʻ", text).replace("'", "ʼ")


# ---------- Latin -> Cyrillic for the TTS model (Cell 9) ----------
_VOWELS = "aeiou"
# Order matters: longer and more specific patterns come first.
_LATIN_TO_CYRILLIC = [
    (r"s'h", "сҳ"),  # Is'hoq -> Исҳоқ, not ш
    (r"yo'", "йў"),  # yo'l -> йўл, not ё
    (r"o'", "ў"),
    (r"g'", "ғ"),
    (r"sh", "ш"),
    (r"ch", "ч"),
    (r"(?<=[bcdfghjklmnpqrstvxz])ye", "ъе"),  # obyekt -> объект
    (r"ye", "е"),
    (r"yo", "ё"),
    (r"yu", "ю"),
    (r"ya", "я"),
    (rf"(?<![a-z'ўғшч])e|(?<=[{_VOWELS}ўёюя])e", "э"),  # ertaga -> эртага, poeziya -> поэзия
    (r"'", "ъ"),  # ma'no -> маъно
]
_SINGLE_LETTERS = str.maketrans(
    dict(zip("abcdefghijklmnopqrstuvwxyz", "абкдефгҳижклмнопқрстуввхйз"))
)


def latin_to_cyrillic(text: str) -> str:
    """Uzbek Latin -> lowercase Cyrillic. Cyrillic input is first converted to Latin."""
    text = expand_text(text)
    for pattern, replacement in _LATIN_TO_CYRILLIC:
        text = re.sub(pattern, replacement, text)
    return text.translate(_SINGLE_LETTERS)
