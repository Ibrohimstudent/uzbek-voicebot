"""Speech-to-text: whisper-small + LoRA (notebook Cells 5, 6 and 8)."""
import logging
import threading
import time
from pathlib import Path

import numpy as np
import torch
from transformers import WhisperForConditionalGeneration, WhisperProcessor

from app.config import resolve_device, resolve_model, settings
from app.services.audio import SAMPLE_RATE, load_audio
from app.text_norm import normalize_text, to_display

logger = logging.getLogger(__name__)

LANGUAGE, TASK = "uzbek", "transcribe"
MAX_TARGET_TOKENS = 200


class SpeechToText:
    def __init__(self) -> None:
        self.device = resolve_device()
        self.dtype = torch.float16 if self.device.startswith("cuda") else torch.float32
        self._lock = threading.Lock()

        merged = resolve_model(settings.stt_model_path)
        adapter = resolve_model(settings.stt_adapter_path)
        if merged:
            self.variant, self.source = "merged", merged
            model = self._load_whisper(merged)
        elif adapter:
            from peft import PeftModel

            self.variant, self.source = "lora", adapter
            model = PeftModel.from_pretrained(self._load_whisper(settings.stt_base_model), adapter)
            model = model.merge_and_unload()  # same output, no LoRA overhead per call
        else:
            self.variant, self.source = "base", settings.stt_base_model
            logger.warning(
                "No fine-tuned STT model at STT_MODEL_PATH=%r or STT_ADAPTER_PATH=%r. Falling "
                "back to the BASE model %s: Uzbek transcripts will be much worse.",
                settings.stt_model_path, settings.stt_adapter_path, settings.stt_base_model,
            )
            model = self._load_whisper(settings.stt_base_model)

        self.model = model.to(self.device, dtype=self.dtype).eval()
        self.processor = self._load_processor()
        logger.info("STT ready: %s (%s) on %s", self.variant, self.source, self.device)

    def _load_whisper(self, source: str) -> WhisperForConditionalGeneration:
        model = WhisperForConditionalGeneration.from_pretrained(source, dtype=self.dtype)
        model.generation_config.language = LANGUAGE
        model.generation_config.task = TASK
        model.generation_config.forced_decoder_ids = None  # replaced by language/task
        model.generation_config.max_length = MAX_TARGET_TOKENS
        model.config.use_cache = True
        return model

    def _load_processor(self) -> WhisperProcessor:
        # The notebook saves the processor next to the weights. LoRA does not change it, so the
        # base model's processor is an equivalent fallback.
        has_own = not Path(self.source).is_dir() or any(
            (Path(self.source) / name).exists()
            for name in ("processor_config.json", "preprocessor_config.json")
        )
        source = self.source if has_own else settings.stt_base_model
        return WhisperProcessor.from_pretrained(source, language=LANGUAGE, task=TASK)

    @torch.inference_mode()
    def transcribe(self, audio: np.ndarray) -> str:
        """16 kHz mono float32, up to 30 s -> raw Whisper text."""
        inputs = self.processor.feature_extractor(
            [audio], sampling_rate=SAMPLE_RATE, return_tensors="pt", return_attention_mask=True
        )
        with self._lock:
            ids = self.model.generate(
                input_features=inputs.input_features.to(self.device, dtype=self.dtype),
                attention_mask=inputs.attention_mask.to(self.device),
                use_cache=True,
            )
        return self.processor.batch_decode(ids, skip_special_tokens=True)[0].strip()

    def run(self, data: bytes) -> dict:
        """Encoded audio -> normalized text (for the FAQ), display text and the time taken."""
        started = time.perf_counter()
        normalized = normalize_text(self.transcribe(load_audio(data)))
        return {
            "normalized": normalized,
            "transcript": to_display(normalized),
            "stt_time_s": time.perf_counter() - started,
        }
