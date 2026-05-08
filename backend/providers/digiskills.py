"""
DigiSkills.pk provider.

DigiSkills doesn't expose a public API. We maintain a small curated catalog of
their flagship courses so they show up alongside other providers when the
admin refreshes content. The list is intentionally short and conservative —
enrolment rounds are time-limited, so the URLs point to the program homepage
and to course-info pages where the full catalog is browsable.
"""

from __future__ import annotations

from providers.base import ContentProvider, normalize

# Map skill_id -> known DigiSkills batch / track names.
_DIGISKILLS_CATALOG: dict[str, list[dict]] = {
    "html-css": [
        {"title": "WordPress (DigiSkills)", "url": "https://digiskills.pk/", "type": "course"},
    ],
    "javascript": [
        {"title": "Freelancing — JS Track (DigiSkills)", "url": "https://digiskills.pk/", "type": "course"},
    ],
    "python": [
        {"title": "Python Programming (DigiSkills)", "url": "https://digiskills.pk/", "type": "course"},
    ],
    "ui-ux": [
        {"title": "Graphic Design (DigiSkills)", "url": "https://digiskills.pk/", "type": "course"},
    ],
    "tech-writing": [
        {"title": "Creative Writing (DigiSkills)", "url": "https://digiskills.pk/", "type": "course"},
    ],
    "data-viz": [
        {"title": "Data Analysis & Visualization (DigiSkills)", "url": "https://digiskills.pk/", "type": "course"},
    ],
    "agile": [
        {"title": "Freelancing Foundations (DigiSkills)", "url": "https://digiskills.pk/", "type": "course"},
    ],
}


class DigiSkillsProvider(ContentProvider):
    name = "digiskills"
    homepage = "https://digiskills.pk/"

    def fetch(self, skill_id: str) -> list[dict]:
        entries = _DIGISKILLS_CATALOG.get(skill_id, [])
        return [
            normalize(
                provider="digiskills",
                skill_id=skill_id,
                title=e["title"],
                type_=e["type"],
                url=e["url"],
                language="ur",          # DigiSkills delivery language is Urdu.
                quality_score=85.0,
                is_free=True,
                has_certificate=True,
                recency_year=2024,
                rating=4.4,
            )
            for e in entries
        ]
