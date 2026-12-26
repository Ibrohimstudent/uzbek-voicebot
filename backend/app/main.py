"""Uzbek call-center voicebot API: STT -> bank FAQ search -> TTS."""
import base64
import logging
import os
import time
from contextlib import asynccontextmanager

# Must be set before transformers / tokenizers are imported.
os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")

from fastapi import FastAPI, File, HTTPException, Request, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from app.config import settings
from app.services.audio import AudioError
from app.services.responder import BankResponder
from app.services.stt import SpeechToText
from app.services.tts import TextToSpeech

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.stt = SpeechToText()
    app.state.faq = BankResponder()
    app.state.tts = TextToSpeech()
    yield


app = FastAPI(title="Uzbek Voicebot API", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
    expose_headers=["X-TTS-Time-S"],
)


class HealthResponse(BaseModel):
    status: str
    device: str
    stt_variant: str  # merged | lora | base ("base" = the fine-tuned weights were not found)
    faq_entries: int


class SttResponse(BaseModel):
    transcript: str
    stt_time_s: float


class TtsRequest(BaseModel):
    text: str = Field(min_length=1, max_length=settings.max_tts_chars)


class AskRequest(BaseModel):
    text: str = Field(min_length=1, max_length=300)


class AskResponse(BaseModel):
    transcript: str
    intent: str
    score: float
    reply: str
    faq_time_s: float
    tts_time_s: float
    total_time_s: float
    audio_base64: str


class ProcessResponse(BaseModel):
    transcript: str
    intent: str
    score: float
    reply: str
    stt_time_s: float
    faq_time_s: float
    tts_time_s: float
    total_time_s: float
    audio_base64: str


@app.exception_handler(AudioError)
async def audio_error(_: Request, error: AudioError) -> JSONResponse:
    return JSONResponse(status_code=422, content={"detail": str(error)})


def read_upload(file: UploadFile) -> bytes:
    limit = settings.max_upload_mb * 1024 * 1024
    data = file.file.read(limit + 1)
    if len(data) > limit:
        raise HTTPException(413, f"Fayl {settings.max_upload_mb} MB dan katta bo‘lmasligi kerak.")
    return data


# Plain `def` endpoints run in a thread pool, so inference does not block the event loop.
@app.get("/health", response_model=HealthResponse)
def health(request: Request):
    state = request.app.state
    return {
        "status": "ok",
        "device": state.stt.device,
        "stt_variant": state.stt.variant,
        "faq_entries": len(state.faq.entries),
    }


@app.post("/api/stt", response_model=SttResponse)
def stt(request: Request, file: UploadFile = File(...)):
    result = request.app.state.stt.run(read_upload(file))
    return {"transcript": result["transcript"], "stt_time_s": round(result["stt_time_s"], 3)}


@app.post("/api/tts", response_class=Response, responses={200: {"content": {"audio/wav": {}}}})
def tts(request: Request, body: TtsRequest):
    try:
        result = request.app.state.tts.run(body.text)
    except ValueError as error:
        raise HTTPException(422, "Matnda o‘qiladigan so‘z topilmadi.") from error
    return Response(
        content=result["wav"],
        media_type="audio/wav",
        headers={
            "Content-Disposition": 'inline; filename="speech.wav"',
            "X-TTS-Time-S": f"{result['tts_time_s']:.3f}",
        },
    )


@app.post("/api/process", response_model=ProcessResponse)
def process(request: Request, file: UploadFile = File(...)):
    """handle_call() from notebook Cell 11."""
    state = request.app.state
    data = read_upload(file)
    started = time.perf_counter()
    heard = state.stt.run(data)
    faq_started = time.perf_counter()
    answer = state.faq.get_bank_reply(heard["normalized"], threshold=settings.faq_threshold)
    faq_time = time.perf_counter() - faq_started
    speech = state.tts.run(answer["reply"])
    return {
        "transcript": heard["transcript"],
        **answer,
        "stt_time_s": round(heard["stt_time_s"], 3),
        "faq_time_s": round(faq_time, 3),
        "tts_time_s": round(speech["tts_time_s"], 3),
        "total_time_s": round(time.perf_counter() - started, 3),
        "audio_base64": base64.b64encode(speech["wav"]).decode("ascii"),
    }


@app.post("/api/ask", response_model=AskResponse)
def ask(request: Request, body: AskRequest):
    """Typed question: the same loop as /api/process without speech recognition."""
    state = request.app.state
    started = time.perf_counter()
    answer = state.faq.get_bank_reply(body.text, threshold=settings.faq_threshold)
    faq_time = time.perf_counter() - started
    speech = state.tts.run(answer["reply"])
    return {
        "transcript": body.text,
        **answer,
        "faq_time_s": round(faq_time, 3),
        "tts_time_s": round(speech["tts_time_s"], 3),
        "total_time_s": round(time.perf_counter() - started, 3),
        "audio_base64": base64.b64encode(speech["wav"]).decode("ascii"),
    }
