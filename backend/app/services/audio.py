"""Decode any uploaded audio to 16 kHz mono float32, and encode waveforms to WAV."""
import io
import math
import os
import shutil
import subprocess
import tempfile
from functools import lru_cache

import numpy as np
import soundfile as sf
from scipy.signal import resample_poly

SAMPLE_RATE = 16_000
MIN_DURATION_S = 0.3
MAX_DURATION_S = 30.0  # Whisper's window
DECODE_TIMEOUT_S = 60


class AudioError(ValueError):
    """The upload is not usable audio. The message is shown to the user, so it is in Uzbek."""


@lru_cache
def ffmpeg_path() -> str | None:
    """System ffmpeg, or the binary bundled with imageio-ffmpeg."""
    if found := shutil.which("ffmpeg"):
        return found
    try:
        import imageio_ffmpeg

        return imageio_ffmpeg.get_ffmpeg_exe()
    except (ImportError, RuntimeError):
        return None


def _decode_soundfile(data: bytes) -> np.ndarray:
    """Same decoding as load_audio() in notebook Cell 5."""
    audio, rate = sf.read(io.BytesIO(data), dtype="float32", always_2d=True)
    audio = audio.mean(axis=1)
    if rate != SAMPLE_RATE:
        divisor = math.gcd(rate, SAMPLE_RATE)
        audio = resample_poly(audio, SAMPLE_RATE // divisor, rate // divisor)
    return audio.astype(np.float32)


def _decode_ffmpeg(data: bytes) -> np.ndarray:
    """WebM/Opus, MP4/AAC and everything else libsndfile cannot read."""
    ffmpeg = ffmpeg_path()
    if ffmpeg is None:
        raise AudioError("Bu audio formatini o‘qish uchun serverda ffmpeg o‘rnatilmagan.")
    # A temp file rather than a pipe: MP4 (Safari) needs a seekable input.
    fd, path = tempfile.mkstemp(suffix=".audio")
    try:
        with os.fdopen(fd, "wb") as file:
            file.write(data)
        result = subprocess.run(
            [
                ffmpeg, "-nostdin", "-v", "error",
                "-protocol_whitelist", "file,pipe",
                "-i", path, "-vn", "-t", str(MAX_DURATION_S + 1),
                "-ac", "1", "-ar", str(SAMPLE_RATE), "-f", "f32le", "pipe:1",
            ],
            capture_output=True,
            timeout=DECODE_TIMEOUT_S,
        )
    except subprocess.TimeoutExpired as error:
        raise AudioError("Audio faylni o‘qish juda uzoq davom etdi.") from error
    finally:
        os.unlink(path)
    if result.returncode != 0 or not result.stdout:
        raise AudioError("Audio faylni o‘qib bo‘lmadi. WAV, MP3, WebM yoki OGG yuklang.")
    return np.frombuffer(result.stdout, dtype="<f4").astype(np.float32)


def load_audio(data: bytes) -> np.ndarray:
    if not data:
        raise AudioError("Audio fayl bo‘sh.")
    try:
        audio = _decode_soundfile(data)
    except (sf.LibsndfileError, RuntimeError):
        audio = _decode_ffmpeg(data)

    duration = len(audio) / SAMPLE_RATE
    if duration < MIN_DURATION_S:
        raise AudioError("Audio juda qisqa. Kamida bir soniya gapiring.")
    if duration > MAX_DURATION_S + 0.5:
        raise AudioError(f"Audio {MAX_DURATION_S:.0f} soniyadan uzun bo‘lmasligi kerak.")
    return audio[: int(MAX_DURATION_S * SAMPLE_RATE)]


def to_wav_bytes(waveform: np.ndarray, rate: int) -> bytes:
    buffer = io.BytesIO()
    sf.write(buffer, waveform, rate, format="WAV", subtype="PCM_16")
    return buffer.getvalue()
