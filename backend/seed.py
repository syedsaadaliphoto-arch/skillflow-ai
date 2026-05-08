"""
Seed script: idempotently load skills, careers, resources, and quizzes from
frontend/public/data/*.json into MongoDB.

Usage:
    python seed.py                # uses CONTENT_DIR from config
    python seed.py --force        # drops collections first (for clean re-seed)
    docker compose run --rm api python seed.py
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from app import create_app
from extensions import mongo


def _load_json(path: Path) -> object:
    with path.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def seed(force: bool = False) -> None:
    app = create_app()
    with app.app_context():
        content_dir: Path = app.config["CONTENT_DIR"]
        if not content_dir.exists():
            raise SystemExit(f"CONTENT_DIR does not exist: {content_dir}")

        skills = _load_json(content_dir / "skills.json")
        careers = _load_json(content_dir / "careers.json")
        resources = _load_json(content_dir / "resources.json")
        quizzes = _load_json(content_dir / "quizzes.json")

        if not isinstance(skills, dict) or not isinstance(careers, list) \
                or not isinstance(resources, list) or not isinstance(quizzes, dict):
            raise SystemExit("Unexpected content shapes — refusing to seed.")

        if force:
            for c in ("skills", "careers", "resources", "quizzes"):
                mongo.db[c].drop()

        # Skills — keyed by id.
        for skill_id, skill in skills.items():
            doc = {**skill, "_id": skill_id}
            doc.pop("id", None)
            mongo.db.skills.replace_one({"_id": skill_id}, doc, upsert=True)

        # Careers — list of dicts with `id` field.
        for career in careers:
            cid = career["id"]
            doc = {**career, "_id": cid}
            doc.pop("id", None)
            mongo.db.careers.replace_one({"_id": cid}, doc, upsert=True)

        # Resources — JSON uses camelCase fields like skillId; we store as snake_case.
        for r in resources:
            rid = r["id"]
            doc = {
                "_id": rid,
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
                "views": r.get("views"),
                "rating": r.get("rating"),
                "recency_year": r.get("recencyYear"),
                "blacklisted": bool(r.get("blacklisted", False)),
            }
            mongo.db.resources.replace_one({"_id": rid}, doc, upsert=True)

        # Quizzes — keyed by skill id.
        for skill_id, questions in quizzes.items():
            mongo.db.quizzes.replace_one(
                {"_id": skill_id},
                {"_id": skill_id, "skill_id": skill_id, "questions": questions},
                upsert=True,
            )

        print(
            f"Seeded: {len(skills)} skills, {len(careers)} careers, "
            f"{len(resources)} resources, {len(quizzes)} quiz banks."
        )


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed SkillFlow content into Mongo.")
    parser.add_argument("--force", action="store_true", help="Drop content collections before seeding.")
    args = parser.parse_args()
    seed(force=args.force)


if __name__ == "__main__":
    main()
