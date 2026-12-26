"""Fast checks without model weights: python -m pytest"""
import io
import subprocess

import numpy as np
import pytest
import soundfile as sf

from app.config import resolve_model
from app.services.audio import SAMPLE_RATE, AudioError, ffmpeg_path, load_audio
from app.text_norm import latin_to_cyrillic, normalize_text, to_display


# The notebook's own assertions from Cells 3 and 9.
@pytest.mark.parametrize("raw, expected", [
    ("Ўзбекистон Республикаси", "o'zbekiston respublikasi"),
    ("O‘zbekiston, Oʻzbekiston; O`zbekiston!", "o'zbekiston o'zbekiston o'zbekiston"),
    ("Ba’zan noto‘g‘ri ma’no", "ba'zan noto'g'ri ma'no"),
    ("Narxi 150 000 so‘m.", "narxi bir yuz ellik ming so'm"),
    ("‘Yangi’ tog‘ — go‘zal", "yangi tog' go'zal"),
])
def test_normalize(raw, expected):
    assert normalize_text(raw) == expected


@pytest.mark.parametrize("raw, expected", [
    ("Yo'lovchilar yangi yo'ldan yurdi", "йўловчилар янги йўлдан юрди"),
    ("Ertaga she'r o‘qiymiz", "эртага шеър ўқиймиз"),
    ("Is'hoq obyekt, poeziya", "исҳоқ объект, поэзия"),
    ("Toshkent shahri, G‘afur G‘ulom ko‘chasi", "тошкент шаҳри, ғафур ғулом кўчаси"),
])
def test_cyrillic(raw, expected):
    assert latin_to_cyrillic(raw) == expected


def test_display():
    assert to_display("o'zbek ma'no") == "oʻzbek maʼno"


def tone_wav(seconds: float, rate: int = 48_000) -> bytes:
    t = np.arange(int(seconds * rate)) / rate
    stereo = np.stack([0.3 * np.sin(2 * np.pi * 440 * t)] * 2, axis=1)
    buffer = io.BytesIO()
    sf.write(buffer, stereo, rate, format="WAV")
    return buffer.getvalue()


@pytest.mark.parametrize("fmt, codec", [
    ("wav", "pcm_s16le"), ("mp3", "libmp3lame"), ("webm", "libopus"), ("ogg", "libopus"),
    ("ogg", "libvorbis"), ("mp4", "aac"),
])
def test_decode(fmt, codec, tmp_path):
    out = tmp_path / f"clip.{fmt}"
    subprocess.run(
        [ffmpeg_path(), "-v", "error", "-i", "pipe:0", "-c:a", codec, str(out)],
        input=tone_wav(2), check=True,
    )
    audio = load_audio(out.read_bytes())
    assert audio.dtype == np.float32 and audio.ndim == 1
    assert len(audio) / SAMPLE_RATE == pytest.approx(2, abs=0.15)
    peak = np.fft.rfftfreq(len(audio), 1 / SAMPLE_RATE)[np.abs(np.fft.rfft(audio)).argmax()]
    assert peak == pytest.approx(440, abs=3)


def test_streamed_webm_without_duration(tmp_path):
    """MediaRecorder writes WebM without a duration header, like ffmpeg does to a pipe."""
    webm = subprocess.run(
        [ffmpeg_path(), "-v", "error", "-i", "pipe:0", "-c:a", "libopus", "-f", "webm", "pipe:1"],
        input=tone_wav(2), check=True, capture_output=True,
    ).stdout
    assert len(load_audio(webm)) / SAMPLE_RATE == pytest.approx(2, abs=0.15)


@pytest.mark.parametrize("data", [b"", b"this is not audio" * 100, tone_wav(0.05), tone_wav(32)])
def test_bad_audio(data):
    with pytest.raises(AudioError):
        load_audio(data)


def test_resolve_model():
    assert resolve_model("models/does-not-exist") is None
    assert resolve_model(r"C:\nowhere\model") is None
    assert resolve_model("") is None
    assert resolve_model("someone/whisper-small-uz") == "someone/whisper-small-uz"
