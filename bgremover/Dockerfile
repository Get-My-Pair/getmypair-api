# Optional: container build (Cloud Run or any Docker host).
# On EC2 the service runs under PM2 instead; see deploy/scripts/setup-bgremover.sh.
FROM python:3.11-slim

ENV PYTHONUNBUFFERED=1 \
    U2NET_HOME=/models

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Bake the model into the image so cold starts do not download it from GitHub.
ARG BG_MODEL=isnet-general-use
ENV BG_MODEL=${BG_MODEL}
RUN python -c "import os; from rembg import new_session; new_session(os.environ['BG_MODEL'])"

COPY main.py .

CMD exec uvicorn main:app --host 0.0.0.0 --port ${PORT:-8080}
