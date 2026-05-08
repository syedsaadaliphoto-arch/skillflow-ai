"""
Coursera provider — public catalog API where available, mock fallback otherwise.
"""

from __future__ import annotations

from providers.base import ContentProvider, normalize


class CourseraProvider(ContentProvider):
    name = "coursera"
    homepage = "https://www.coursera.org/"

    def fetch(self, skill_id: str) -> list[dict]:
        # Coursera's public catalog requires partner credentials; ship mock fixtures.
        return [
            normalize(
                provider="coursera",
                skill_id=skill_id,
                title=f"{skill_id.replace('-', ' ').title()} Specialization (mock)",
                type_="course",
                url=f"https://www.coursera.org/search?query={skill_id}",
                language="en",
                quality_score=90.0,
                duration_minutes=1800,
                is_free=True,           # auditable for free
                has_certificate=True,
                rating=4.7,
                recency_year=2024,
            ),
        ]
