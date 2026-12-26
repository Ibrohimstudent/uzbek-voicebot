"""FAQ search quality on paraphrases and off-topic questions (tests/faq_cases.json)."""
import json
from pathlib import Path

from app.config import Settings
from app.services.responder import BankResponder

CASES = json.loads((Path(__file__).parent / "faq_cases.json").read_text(encoding="utf-8"))


def test_every_faq_question_finds_itself():
    responder = BankResponder()
    for entry in responder.entries:
        assert responder.get_bank_reply(entry["question"])["intent"] == entry["intent"]


def test_quality():
    responder = BankResponder()
    threshold = Settings.model_fields["faq_threshold"].default
    results = [
        (expected, responder.get_bank_reply(question, threshold)["intent"])
        for question, expected in CASES["notebook"] + CASES["extra"]
    ]
    bank = [(e, got) for e, got in results if e != "fallback"]
    off_topic = [got for e, got in results if e == "fallback"]
    assert sum(e == got for e, got in bank) >= 30, bank  # of 36
    assert sum(got != "fallback" for got in off_topic) <= 1, off_topic  # of 14


def test_empty():
    assert BankResponder().get_bank_reply("?!")["intent"] == "fallback"
