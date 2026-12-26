"""Bank FAQ search by spelling similarity (character n-gram TF-IDF).

This replaces the notebook's MiniLM embeddings: that model was not trained on Uzbek and picked
wrong answers with high scores. Shared letter groups also tolerate Whisper's typos.
Check changes with tests/test_faq.py.
"""
import json
import logging
from pathlib import Path
from typing import Any

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer

from app.text_norm import normalize_text

logger = logging.getLogger(__name__)

FAQ_PATH = Path(__file__).resolve().parent.parent / "data" / "bank_faq.json"
FALLBACK_REPLY = (
    "Kechirasiz, savolingizni to‘liq tushunmadim. Iltimos, karta, kredit, pul o‘tkazmasi "
    "yoki ish vaqti haqidagi savolingizni qaytadan ayting."
)


class TextIndex:
    """Cosine similarity between a query and a fixed list of texts."""

    def __init__(self, texts: list[str]) -> None:
        self._vectorizer = TfidfVectorizer(
            analyzer="char_wb", ngram_range=(2, 4), sublinear_tf=True
        )
        self._matrix = self._vectorizer.fit_transform([normalize_text(text) for text in texts])

    def scores(self, normalized_query: str) -> np.ndarray:
        return (self._vectorizer.transform([normalized_query]) @ self._matrix.T).toarray()[0]


class BankResponder:
    def __init__(self) -> None:
        self.entries = json.loads(FAQ_PATH.read_text(encoding="utf-8"))
        if len({entry["intent"] for entry in self.entries}) != len(self.entries):
            raise ValueError(f"Duplicate intent names in {FAQ_PATH}")
        self._questions = TextIndex([entry["question"] for entry in self.entries])
        self._answers = TextIndex([entry["answer"] for entry in self.entries])
        logger.info("FAQ ready: %d entries", len(self.entries))

    def get_bank_reply(self, transcript: str, threshold: float = 0.25) -> dict[str, Any]:
        """The closest FAQ answer, or a polite fallback below the threshold."""
        query = normalize_text(transcript)
        if not query:
            return {"intent": "fallback", "score": 0.0, "reply": FALLBACK_REPLY}
        # Answers often hold the word a caller uses when the question does not.
        scores = (self._questions.scores(query) + self._answers.scores(query)) / 2
        best = int(scores.argmax())
        score = float(scores[best])
        matched = score >= threshold
        return {
            "intent": self.entries[best]["intent"] if matched else "fallback",
            "score": round(score, 3),
            "reply": self.entries[best]["answer"] if matched else FALLBACK_REPLY,
        }
