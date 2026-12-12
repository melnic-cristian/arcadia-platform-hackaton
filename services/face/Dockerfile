# Build context: services/face
FROM python:3.11-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY pipeline.py app.py ./
# Models are part of the image: no download when the service starts.
RUN python -c "import pipeline; pipeline.model_path('yunet'); pipeline.model_path('sface'); pipeline.model_path('auraface')"
CMD ["sh", "-c", "uvicorn app:app --host :: --port ${PORT:-8000}"]
