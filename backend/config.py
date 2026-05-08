"""
Configuration loaded from environment variables.

Three concrete configs:
    DevelopmentConfig — local dev with debug + permissive CORS.
    ProductionConfig  — for `gunicorn` behind a reverse proxy.
    TestConfig        — used by pytest; points at mongomock.

The factory in app.py picks one based on FLASK_ENV.
"""

from __future__ import annotations

import os
from datetime import timedelta
from pathlib import Path

from dotenv import load_dotenv

# Load .env from the backend directory if present.
_DOTENV = Path(__file__).resolve().parent / ".env"
if _DOTENV.exists():
    load_dotenv(_DOTENV)


class BaseConfig:
    SECRET_KEY: str = os.environ.get("FLASK_SECRET_KEY", os.environ.get("JWT_SECRET_KEY", "dev-secret-change-me"))
    JWT_SECRET_KEY: str = os.environ.get("JWT_SECRET_KEY", "dev-secret-change-me")
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(
        hours=int(os.environ.get("JWT_ACCESS_TOKEN_EXPIRES_HOURS", "24"))
    )
    JWT_HEADER_NAME = "Authorization"
    JWT_HEADER_TYPE = "Bearer"

    MONGO_URI: str = os.environ.get("MONGO_URI", "mongodb://localhost:27017/skillflow")

    CORS_ORIGINS: list[str] = [
        origin.strip()
        for origin in os.environ.get(
            "CORS_ORIGINS", "http://localhost:5173,http://localhost:4173"
        ).split(",")
        if origin.strip()
    ]

    # Path to the frontend JSON content used by `flask seed`.
    CONTENT_DIR: Path = Path(
        os.environ.get(
            "CONTENT_DIR",
            str(Path(__file__).resolve().parent.parent / "frontend" / "public" / "data"),
        )
    )


class DevelopmentConfig(BaseConfig):
    DEBUG = True


class ProductionConfig(BaseConfig):
    DEBUG = False


class TestConfig(BaseConfig):
    TESTING = True
    DEBUG = False
    # Tests force this; app.py inspects TESTING and substitutes mongomock.
    MONGO_URI = "mongodb://localhost:27017/skillflow_test"
    JWT_SECRET_KEY = "test-secret"


def select_config(name: str | None = None) -> type[BaseConfig]:
    """Pick a config class based on env name."""
    env = (name or os.environ.get("FLASK_ENV", "development")).lower()
    if env in {"production", "prod"}:
        return ProductionConfig
    if env in {"test", "testing"}:
        return TestConfig
    return DevelopmentConfig
