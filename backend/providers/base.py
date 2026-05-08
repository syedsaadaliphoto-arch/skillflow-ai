"""Provider interface."""

from __future__ import annotations

import hashlib
from abc import ABC, abstractmethod
from typing import Optional


class ContentProvider(ABC):
    name: str = "abstract"
    homepage: str = ""

    @abstractmethod
    def fetch(self, skill_id: str) -> list[dict]:
        """
        Return a list of resource documents for the given skill_id.

        Each dict should match the resources collection schema:
            _id, skill_id, title, type, url, provider, language,
            quality_score, duration_minutes?, is_free, has_certificate,
            views?, rating?, recency_year?, blacklisted=False
        """

    @staticmethod
    def stable_id(provider: str, url: str) -> str:
        """Deterministic id for upsert: provider + sha1(url)."""
        digest = hashlib.sha1(url.encode("utf-8")).hexdigest()[:16]
        return f"{provider}-{digest}"

    @staticmethod
    def has_credentials() -> bool:
        """Subclasses with API keys override this; default = no creds needed."""
        return True


def normalize(
    provider: str,
    skill_id: str,
    title: str,
    type_: str,
    url: str,
    language: str,
    quality_score: float,
    *,
    duration_minutes: Optional[int] = None,
    is_free: bool = True,
    has_certificate: bool = False,
    views: Optional[int] = None,
    rating: Optional[float] = None,
    recency_year: Optional[int] = None,
) -> dict:
    """Helper that returns a resource doc with safe defaults."""
    return {
        "_id": ContentProvider.stable_id(provider, url),
        "skill_id": skill_id,
        "title": title,
        "type": type_,
        "url": url,
        "provider": provider,
        "language": language,
        "quality_score": quality_score,
        "duration_minutes": duration_minutes,
        "is_free": is_free,
        "has_certificate": has_certificate,
        "views": views,
        "rating": rating,
        "recency_year": recency_year,
        "blacklisted": False,
    }
