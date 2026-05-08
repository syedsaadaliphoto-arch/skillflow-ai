"""
Test fixtures.

We use mongomock (configured in extensions.MongoExtension when TESTING=True),
so tests need no running database. Each test gets a fresh Mongo by re-creating
the app — collections live inside the mongomock client which is recreated per
app instance.
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path

import pytest

# Make the backend directory importable.
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

# Force the test config before app import.
os.environ["FLASK_ENV"] = "test"

from app import create_app  # noqa: E402
from config import TestConfig  # noqa: E402
from extensions import mongo  # noqa: E402


def _seed_minimal(db) -> None:
    """A tiny but realistic content set so the analysis engine has something to chew on."""
    skills = {
        "python": {"_id": "python", "estimatedHours": 40, "prerequisites": []},
        "sql": {"_id": "sql", "estimatedHours": 30, "prerequisites": []},
        "statistics": {"_id": "statistics", "estimatedHours": 50, "prerequisites": []},
        "machine-learning": {"_id": "machine-learning", "estimatedHours": 60, "prerequisites": ["python", "statistics"]},
    }
    for s in skills.values():
        db.skills.insert_one(s)

    db.careers.insert_one({
        "_id": "data-scientist",
        "id": "data-scientist",
        "requiredSkills": ["python", "sql", "statistics", "machine-learning"],
    })

    db.resources.insert_many([
        {"_id": "py-001", "skill_id": "python", "title": "Python full course", "type": "video",
         "url": "https://example.com/py", "provider": "youtube", "language": "en",
         "quality_score": 95, "is_free": True, "has_certificate": False, "blacklisted": False},
        {"_id": "py-002", "skill_id": "python", "title": "Python in Urdu", "type": "video",
         "url": "https://example.com/py-ur", "provider": "youtube", "language": "ur",
         "quality_score": 88, "is_free": True, "has_certificate": False, "blacklisted": False},
    ])

    db.quizzes.insert_one({
        "_id": "python", "skill_id": "python",
        "questions": [{"q": "type([])?", "options": ["list", "tuple"], "correct": 0}],
    })


@pytest.fixture
def app():
    app = create_app(TestConfig)
    with app.app_context():
        _seed_minimal(mongo.db)
    yield app


@pytest.fixture
def client(app):
    return app.test_client()
