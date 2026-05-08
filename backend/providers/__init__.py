"""
Pluggable content providers.

Each provider implements a single method `fetch(skill_id) -> list[ResourceDoc]`.
The admin endpoint calls into these to refresh the resources collection.

Phase 3 ships every adapter with a mock-data path so the demo works without
external API keys. Real API calls activate when env vars are present (e.g.
YOUTUBE_API_KEY). Production keys belong in `.env`, never in code.
"""

from __future__ import annotations

from typing import Type

from providers.base import ContentProvider
from providers.coursera import CourseraProvider
from providers.digiskills import DigiSkillsProvider
from providers.freecodecamp import FreeCodeCampProvider
from providers.youtube import YouTubeProvider

PROVIDERS: dict[str, Type[ContentProvider]] = {
    "youtube": YouTubeProvider,
    "coursera": CourseraProvider,
    "digiskills": DigiSkillsProvider,
    "freecodecamp": FreeCodeCampProvider,
}


def get_provider(name: str) -> ContentProvider | None:
    cls = PROVIDERS.get(name)
    return cls() if cls else None


__all__ = ["ContentProvider", "PROVIDERS", "get_provider"]
