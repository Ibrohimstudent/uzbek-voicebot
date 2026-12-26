# CPU image.
#   docker build -t uzbek-voicebot-api .
#   docker run -p 8000:8000 -v "${PWD}/models:/srv/models" -v hf-cache:/root/.cache/huggingface uzbek-voicebot-api
#
# GPU: change "cpu" in TORCH_INDEX below to the CUDA tag for your driver (see pytorch.org), then
# install the NVIDIA Container Toolkit and run with `docker run --gpus all ...`. DEVICE=auto
# picks the GPU up by itself; the CUDA wheels already contain the CUDA libraries.
FROM python:3.13-slim

ARG TORCH_INDEX=https://download.pytorch.org/whl/cpu

RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /srv
ENV PYTHONUNBUFFERED=1

COPY requirements.txt .
# torch first, from the CPU index: the default Linux wheel pulls in gigabytes of CUDA.
RUN pip install --no-cache-dir "$(grep '^torch==' requirements.txt)" --index-url ${TORCH_INDEX} \
    && pip install --no-cache-dir -r requirements.txt

COPY app ./app

EXPOSE 8000
# Models load at startup and are downloaded on the first run, hence the long start period.
HEALTHCHECK --interval=30s --timeout=5s --start-period=600s \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8000/health')"

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
