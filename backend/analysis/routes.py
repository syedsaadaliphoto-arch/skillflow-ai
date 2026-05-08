"""
/api/analysis — skill-gap analysis + persisted learning paths.
"""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required

from analysis.engine import analyze_skill_gap
from extensions import mongo

analysis_bp = Blueprint("analysis", __name__)


def _strip_id(doc: dict) -> dict:
    if "_id" in doc:
        doc = dict(doc)
        doc["id"] = doc.pop("_id")
    return doc


def _load_content() -> tuple[dict, list]:
    skills = {s["_id"]: _strip_id(s) for s in mongo.db.skills.find({})}
    careers = [_strip_id(c) for c in mongo.db.careers.find({})]
    return skills, careers


@analysis_bp.post("/skill-gap")
def skill_gap():
    """
    Body: { career_id: str, known_skill_ids: [str] }
    Returns: gap-analysis result.
    Public — auth not required so the home-page demo works without an account.
    """
    body = request.get_json(silent=True) or {}
    career_id = body.get("career_id") or ""
    known = body.get("known_skill_ids") or []
    if not career_id:
        return jsonify(error="missing_career_id"), 400
    if not isinstance(known, list):
        return jsonify(error="known_skill_ids_must_be_array"), 400

    skills, careers = _load_content()
    result = analyze_skill_gap(skills, careers, career_id, known)
    return jsonify(result), 200


@analysis_bp.post("/learning-paths")
@jwt_required()
def save_learning_path():
    """
    Persist the analysis result for the current user. Body: same as /skill-gap.
    Each user has at most one ACTIVE path; older paths get ARCHIVED.
    """
    user_id = get_jwt_identity()
    body = request.get_json(silent=True) or {}
    career_id = body.get("career_id") or ""
    known = body.get("known_skill_ids") or []
    if not career_id:
        return jsonify(error="missing_career_id"), 400

    skills, careers = _load_content()
    result = analyze_skill_gap(skills, careers, career_id, known)

    # Archive previous active paths.
    mongo.db.learning_paths.update_many(
        {"user_id": user_id, "status": "ACTIVE"},
        {"$set": {"status": "ARCHIVED"}},
    )

    path_id = str(uuid.uuid4())
    mongo.db.learning_paths.insert_one({
        "_id": path_id,
        "user_id": user_id,
        "career_id": career_id,
        "status": "ACTIVE",
        "current_progress": 0.0,
        "created_at": datetime.now(timezone.utc),
    })

    # Persist modules.
    for m in result["modules"]:
        mongo.db.modules.insert_one({
            "_id": f"{path_id}__{m['id']}",
            "path_id": path_id,
            "skill_id": m["skill_id"],
            "sequence_order": m["sequence_order"],
            "week_number": m["week_number"],
            "status": m["status"],
            "is_remedial": False,
            "last_quiz_score": None,
        })

    # Update user profile.
    mongo.db.users.update_one(
        {"_id": user_id},
        {"$set": {"target_career_id": career_id, "known_skill_ids": result["known_skill_ids"]}},
    )

    return jsonify(path_id=path_id, **result), 201


@analysis_bp.get("/learning-paths/active")
@jwt_required()
def get_active_path():
    user_id = get_jwt_identity()
    path = mongo.db.learning_paths.find_one({"user_id": user_id, "status": "ACTIVE"})
    if not path:
        return jsonify(error="no_active_path"), 404

    modules = list(
        mongo.db.modules.find({"path_id": path["_id"]}).sort("sequence_order", 1)
    )
    return jsonify(
        path_id=path["_id"],
        career_id=path["career_id"],
        status=path["status"],
        current_progress=path["current_progress"],
        created_at=path["created_at"].isoformat() if path.get("created_at") else None,
        modules=[_strip_id(m) for m in modules],
    ), 200


@analysis_bp.patch("/modules/<module_id>")
@jwt_required()
def update_module(module_id: str):
    """
    Body: { status?: "in-progress"|"completed"|"remedial", quiz_score?: int }
    Verifies the module belongs to the current user before mutating.
    """
    user_id = get_jwt_identity()
    body = request.get_json(silent=True) or {}

    module = mongo.db.modules.find_one({"_id": module_id})
    if not module:
        return jsonify(error="not_found"), 404

    path = mongo.db.learning_paths.find_one({"_id": module["path_id"]})
    if not path or path.get("user_id") != user_id:
        return jsonify(error="forbidden"), 403

    update: dict = {}
    if "status" in body and body["status"] in {"locked", "available", "in-progress", "completed", "remedial"}:
        update["status"] = body["status"]
        update["is_remedial"] = body["status"] == "remedial"
    if "quiz_score" in body:
        update["last_quiz_score"] = int(body["quiz_score"])

    if not update:
        return jsonify(error="no_valid_fields"), 400

    mongo.db.modules.update_one({"_id": module_id}, {"$set": update})

    # Recompute progress and unlock the next module if this one was completed.
    if update.get("status") == "completed":
        next_module = mongo.db.modules.find_one({
            "path_id": module["path_id"],
            "sequence_order": int(module["sequence_order"]) + 1,
        })
        if next_module and next_module.get("status") == "locked":
            mongo.db.modules.update_one({"_id": next_module["_id"]}, {"$set": {"status": "available"}})

    all_modules = list(mongo.db.modules.find({"path_id": module["path_id"]}))
    completed = sum(1 for m in all_modules if m.get("status") == "completed")
    progress = round(completed / len(all_modules) * 100, 1) if all_modules else 0.0
    mongo.db.learning_paths.update_one({"_id": module["path_id"]}, {"$set": {"current_progress": progress}})

    return jsonify(ok=True, current_progress=progress), 200
