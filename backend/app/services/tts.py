"""Text-to-speech: MMS-TTS Uzbek Cyrillic (notebook Cell 9).

License note: the MMS-TTS weights are CC-BY-NC 4.0 (non-commercial).
"""
import logging
import re
import threading
import time

import numpy as np
import torch
from transformers import VitsModel, VitsTokenizer, set_seed

from app.config import resolve_device, settings
from app.services.audio import to_wav_bytes
from app.text_norm import latin_to_cyrillic

logger = logging.getLogger(__name__)

SEED = 42


class TextToSpeech:
    def __init__(self) -> None:
        self.device = resolve_device()
        self.tokenizer = VitsTokenizer.from_pretrained(settings.tts_model)
        self.model = VitsModel.from_pretrained(settings.tts_model, dtype=torch.float32)
        self.model.to(self.device).eval()
        self.rate = self.model.config.sampling_rate
        self._vocab = set(self.tokenizer.get_vocab())
        # The seed and speaking_rate are shared state: one synthesis at a time.
        self._lock = threading.Lock()
        logger.info("TTS ready on %s, %d Hz", self.device, self.rate)

    @torch.inference_mode()
    def synthesize(self, text: str, speaking_rate: float = 0.95, seed: int = SEED) -> np.ndarray:
        """Uzbek text (Latin or Cyrillic) -> mono float32 waveform at self.rate."""
        # The TTS vocabulary has no punctuation, so pauses are inserted between phrases here.
        # It also has no ц, щ, ы; the transliterator never produces them.
        with self._lock:
            set_seed(seed)  # VITS samples noise: a fixed seed makes the voice reproducible
            self.model.speaking_rate = speaking_rate
            pieces = []
            for phrase, mark in re.findall(
                r"([^.!?…;:,\n]+)([.!?…;:,\n]*)", latin_to_cyrillic(text)
            ):
                phrase = "".join(ch if ch in self._vocab and ch != "|" else " " for ch in phrase)
                phrase = " ".join(phrase.split())
                if not phrase:
                    continue
                inputs = self.tokenizer(phrase, return_tensors="pt").to(self.device)
                pieces.append(self.model(**inputs).waveform[0].float().cpu().numpy())
                pause = 0.35 if re.search(r"[.!?…\n]", mark) else 0.15
                pieces.append(np.zeros(int(pause * self.rate), dtype=np.float32))
        if not pieces:
            raise ValueError(f"Nothing to synthesize in {text!r}")
        audio = np.concatenate(pieces)
        return 0.95 * audio / max(1.0, float(np.abs(audio).max()))

    def run(self, text: str) -> dict:
        started = time.perf_counter()
        wav = to_wav_bytes(self.synthesize(text), self.rate)
        return {"wav": wav, "tts_time_s": time.perf_counter() - started}
