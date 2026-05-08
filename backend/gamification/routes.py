"""
/api/gamification — XP, streaks, badges.
"""

from __future__ import annotations

from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required

from extensions import mongo
from gamification.engine import apply_event, empty_stats, public_view

gam_bp = Blueprint("gamification", __name__)

ALLOWED_EVENTS = {
    "daily_login",
    "module_started",
    "module_completed",
    "quiz_passed",
    "quiz_perfect",
    "resource_clicked",
    "first_module",
    "career_chosen",
}


def _get_stats(user_id: str) -> dict:
    user = mongo.db.users.find_one({"_id": user_id}) or {}
    return user.get("gamification") or empty_stats()


def _save_stats(user_id: str, stats: dict) -> None:
    mongo.db.users.update_one({"_id": user_id}, {"$set": {"gamification": stats}})


@gam_bp.get("/me")
@jwt_required()
def my_stats():
    user_id = get_jwt_identity()
    stats = _get_stats(user_id)
    return jsonify(public_view(stats)), 200


@gam_bp.post("/event")
@jwt_required()
def record_event():
    """
    Body: { type: str, value?: int, meta?: { languages_used?, progress_percent? } }
    Awards XP, updates streak, recomputes badges. Returns the new public stats.
    """
    body = request.get_json(silent=True) or {}
    event_type = body.get("type") or ""
    if event_type not in ALLOWED_EVENTS:
        return jsonify(error="invalid_event_type"), 400
    value = int(body.get("value") or 1)
    meta = body.get("meta") or None

    user_id = get_jwt_identity()
    stats = _get_stats(user_id)
    apply_event(stats, event_type, value=value, meta=meta)
    _save_stats(user_id, stats)
    return jsonify(public_view(stats)), 200
