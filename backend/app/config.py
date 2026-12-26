"""Settings, read from environment variables or backend/.env (see .env.example)."""
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BACKEND_DIR / ".env", extra="ignore")

    # A local folder (relative to backend/ or absolute) or a Hugging Face Hub id.
    # The merged model wins when both are available.
    stt_model_path: str = "models/whisper-small-uz-merged"
    stt_adapter_path: str = "models/whisper-small-uz-lora"
    stt_base_model: str = "openai/whisper-small"

    tts_model: str = "facebook/mms-tts-uzb-script_cyrillic"
    faq_threshold: float = 0.25

    device: str = "auto"  # auto | cpu | cuda
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    max_upload_mb: int = 25
    max_tts_chars: int = 1000

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


settings = Settings()


def resolve_device() -> str:
    import torch

    if settings.device == "auto":
        return "cuda:0" if torch.cuda.is_available() else "cpu"
    return settings.device


def resolve_model(value: str) -> str | None:
    """Existing folder -> absolute path; Hub id -> unchanged; missing or empty -> None."""
    value = value.strip()
    if not value:
        return None
    path = Path(value)
    path = path if path.is_absolute() else BACKEND_DIR / path
    if path.is_dir() and (
        (path / "config.json").exists() or (path / "adapter_config.json").exists()
    ):
        return str(path)
    # "user/repo" is a Hub id; anything under models/ or with a drive/leading dot is a local path.
    parts = value.replace("\\", "/").split("/")
    is_hub_id = len(parts) == 2 and all(parts) and parts[0] not in {"models", ".", ".."}
    return value if is_hub_id and ":" not in value else None
