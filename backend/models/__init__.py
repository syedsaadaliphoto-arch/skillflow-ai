"""
Document shapes used across the app. We use plain dicts in the collections
(pymongo native), but expose typed-dict aliases here so the rest of the code
reads schema requirements at a glance instead of digging through routes.

Mirrors the SRS Section 6.2 relational schema, mapped onto Mongo collections.
"""

from datetime import datetime
from typing import TypedDict


class UserDoc(TypedDict, total=False):
    _id: str
    name: str
    email: str
    password_hash: str
    preferred_language: str       # "en" | "ur"
    target_career_id: str
    known_skill_ids: list[str]
    created_at: datetime


class LearningPathDoc(TypedDict, total=False):
    _id: str
    user_id: str
    career_id: str
    status: str                    # "ACTIVE" | "COMPLETED" | "ARCHIVED"
    current_progress: float        # 0..100
    created_at: datetime


class ModuleDoc(TypedDict, total=False):
    _id: str
    path_id: str
    skill_id: str
    sequence_order: int
    week_number: int
    status: str                    # "locked" | "available" | "in-progress" | "completed" | "remedial"
    is_remedial: bool
    last_quiz_score: int | None


class ResourceDoc(TypedDict, total=False):
    _id: str
    skill_id: str
    title: str
    type: str
    url: str
    provider: str
    language: str                  # "en" | "ur" | "hi" | "multi"
    quality_score: float
    duration_minutes: int | None
    is_free: bool
    has_certificate: bool
    views: int | None
    rating: float | None
    recency_year: int | None
    blacklisted: bool


class QuizDoc(TypedDict, total=False):
    _id: str
    skill_id: str
    questions: list[dict]
