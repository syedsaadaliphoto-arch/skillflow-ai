"""
YouTube provider.

Uses the YouTube Data API v3 if YOUTUBE_API_KEY is set in the environment;
otherwise returns a small mock fixture so the demo works offline.
The mock is intentionally limited — the point is to prove the integration
shape, not to compete with the curated resources.json catalog.
"""

from __future__ import annotations

import os
from typing import cast
from urllib.parse import urlencode
from urllib.request import urlopen

from providers.base import ContentProvider, normalize


class YouTubeProvider(ContentProvider):
    name = "youtube"
    homepage = "https://www.youtube.com/"

    @staticmethod
    def has_credentials() -> bool:
        return bool(os.environ.get("YOUTUBE_API_KEY"))

    def fetch(self, skill_id: str) -> list[dict]:
        api_key = os.environ.get("YOUTUBE_API_KEY")
        if api_key:
            try:
                return self._fetch_live(skill_id, api_key)
            except Exception:
                # Network/quota failures fall back to mock so the admin call still produces something.
                pass
        return self._fetch_mock(skill_id)

    def _fetch_live(self, skill_id: str, api_key: str) -> list[dict]:  # pragma: no cover - requires key
        params = {
            "part": "snippet",
            "type": "video",
            "maxResults": "5",
            "q": f"{skill_id} tutorial course",
            "key": api_key,
        }
        url = "https://www.googleapis.com/youtube/v3/search?" + urlencode(params)
        with urlopen(url, timeout=5) as resp:  # noqa: S310 - api key auth
            import json
            data = cast(dict, json.load(resp))
        out: list[dict] = []
        for item in data.get("items", []):
            video_id = item.get("id", {}).get("videoId")
            snippet = item.get("snippet", {})
            if not video_id or not snippet.get("title"):
                continue
            out.append(
                normalize(
                    provider="youtube",
                    skill_id=skill_id,
                    title=snippet["title"],
                    type_="video",
                    url=f"https://www.youtube.com/watch?v={video_id}",
                    language="en",
                    quality_score=80.0,
                )
            )
        return out

    def _fetch_mock(self, skill_id: str) -> list[dict]:
        return [
            normalize(
                provider="youtube",
                skill_id=skill_id,
                title=f"{skill_id.title()} — Full Course (mock)",
                type_="video",
                url=f"https://www.youtube.com/results?search_query={skill_id}+full+course",
                language="en",
                quality_score=85.0,
                duration_minutes=180,
                views=500_000,
                rating=4.7,
                recency_year=2024,
            ),
            normalize(
                provider="youtube",
                skill_id=skill_id,
                title=f"{skill_id.title()} in Urdu / Hindi — CodeWithHarry style (mock)",
                type_="video",
                url=f"https://www.youtube.com/results?search_query={skill_id}+urdu",
                language="ur",
                quality_score=78.0,
                duration_minutes=240,
                views=200_000,
                rating=4.6,
                recency_year=2024,
            ),
        ]
