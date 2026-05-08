"""
freeCodeCamp provider.

freeCodeCamp organizes content into top-level certifications. We map our
internal skill_ids to those certifications and produce one resource per match.
"""

from __future__ import annotations

from providers.base import ContentProvider, normalize

_FCC_CERTIFICATIONS: dict[str, dict] = {
    "html-css": {"title": "Responsive Web Design Certification", "slug": "responsive-web-design"},
    "javascript": {"title": "JavaScript Algorithms and Data Structures Certification", "slug": "javascript-algorithms-and-data-structures"},
    "react": {"title": "Front End Development Libraries Certification", "slug": "front-end-development-libraries"},
    "data-viz": {"title": "Data Visualization Certification", "slug": "data-visualization"},
    "rest-apis": {"title": "Back End Development and APIs Certification", "slug": "back-end-development-and-apis"},
    "python": {"title": "Scientific Computing with Python Certification", "slug": "scientific-computing-with-python"},
    "data-analyst": {"title": "Data Analysis with Python Certification", "slug": "data-analysis-with-python"},
    "machine-learning": {"title": "Machine Learning with Python Certification", "slug": "machine-learning-with-python"},
    "data-structures": {"title": "Coding Interview Prep", "slug": "coding-interview-prep"},
    "testing": {"title": "Quality Assurance Certification", "slug": "quality-assurance"},
    "system-design": {"title": "Information Security Certification", "slug": "information-security"},
}


class FreeCodeCampProvider(ContentProvider):
    name = "freecodecamp"
    homepage = "https://www.freecodecamp.org/"

    def fetch(self, skill_id: str) -> list[dict]:
        entry = _FCC_CERTIFICATIONS.get(skill_id)
        if not entry:
            return []
        return [
            normalize(
                provider="freecodecamp",
                skill_id=skill_id,
                title=entry["title"],
                type_="course",
                url=f"https://www.freecodecamp.org/learn/{entry['slug']}/",
                language="en",
                quality_score=92.0,
                is_free=True,
                has_certificate=True,
                rating=4.8,
                recency_year=2024,
            )
        ]
