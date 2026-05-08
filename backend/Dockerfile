FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

# Install dependencies first (better Docker layer caching).
COPY requirements.txt .
RUN pip install -r requirements.txt

# App source.
COPY . .

EXPOSE 5000

# Use gunicorn in the prod image. Compose overrides this for `flask run` in dev.
CMD ["gunicorn", "--bind", "0.0.0.0:5000", "--workers", "2", "--access-logfile", "-", "app:app"]
