# Uzbek voicebot

Bank call-center assistant in Uzbek: speech -> text -> FAQ search -> spoken answer.

- `backend/`: FastAPI, Whisper-small + LoRA, character n-gram FAQ search, MMS-TTS
- `frontend/`: React, Vite, Tailwind CSS

## 1. Add the trained model

Download one of these folders from the notebook's Kaggle output into `backend/models/`:

- `whisper-small-uz-merged/` (preferred; used if both are present)
- `whisper-small-uz-lora/`

Without either, the server loads the base `openai/whisper-small`, logs a warning, and the UI shows
a notice. Other locations: set `STT_MODEL_PATH` / `STT_ADAPTER_PATH` in `backend/.env`.

## 2. Backend (PowerShell, Python 3.12 or 3.13)

```powershell
cd backend
py -3.13 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
.\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8000
```

The first start downloads the public models from Hugging Face. API docs: http://localhost:8000/docs

Tests: `.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt`, then
`.\.venv\Scripts\python.exe -m pytest`

Docker: see the commands at the top of `backend/Dockerfile`.

## 3. Frontend

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

Open http://localhost:5173. The microphone works only on `localhost` or HTTPS.

## 4. Metrics

Replace `frontend/src/data/stt_metrics.csv` with the `stt_metrics.csv` from Kaggle.

## License note

The MMS-TTS weights are CC-BY-NC 4.0: non-commercial use only.
