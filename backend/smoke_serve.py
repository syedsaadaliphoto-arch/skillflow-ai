"""
Local smoke-test runner: starts the API with mongomock as the database and
auto-seeds content from the frontend JSON. Used in CI / dev when MongoDB isn't
running. Not for production — Docker Compose is the production-shaped path.

Run: python smoke_serve.py
"""

from __future__ import annotations

import os

os.environ["FLASK_ENV"] = "test"

from app import create_app  # noqa: E402
from config import TestConfig  # noqa: E402
from extensions import mongo  # noqa: E402
from seed import _load_json  # noqa: E402


def _seed_into(db) -> None:
    cdir = TestConfig().CONTENT_DIR
    skills = _load_json(cdir / "skills.json")
    careers = _load_json(cdir / "careers.json")
    resources = _load_json(cdir / "resources.json")
    quizzes = _load_json(cdir / "quizzes.json")

    for skill_id, skill in skills.items():
        doc = {**skill, "_id": skill_id}
        doc.pop("id", None)
        db.skills.replace_one({"_id": skill_id}, doc, upsert=True)
    for career in careers:
        cid = career["id"]
        doc = {**career, "_id": cid}
        db.careers.replace_one({"_id": cid}, doc, upsert=True)
    for r in resources:
        db.resources.replace_one(
            {"_id": r["id"]},
            {
                "_id": r["id"],
                "skill_id": r["skillId"],
                "title": r["title"],
                "type": r["type"],
                "url": r["url"],
                "provider": r["provider"],
                "language": r["language"],
                "quality_score": r["qualityScore"],
                "duration_minutes": r.get("durationMinutes"),
                "is_free": bool(r.get("isFree", True)),
                "has_certificate": bool(r.get("hasCertificate", False)),
                "blacklisted": False,
            },
            upsert=True,
        )
    for skill_id, questions in quizzes.items():
        db.quizzes.replace_one(
            {"_id": skill_id},
            {"_id": skill_id, "skill_id": skill_id, "questions": questions},
            upsert=True,
        )


app = create_app(TestConfig)
with app.app_context():
    _seed_into(mongo.db)
    print(
        f"Seeded mongomock: {mongo.db.skills.count_documents({})} skills, "
        f"{mongo.db.careers.count_documents({})} careers, "
        f"{mongo.db.resources.count_documents({})} resources, "
        f"{mongo.db.quizzes.count_documents({})} quizzes."
    )

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False, use_reloader=False)
