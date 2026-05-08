"""
/api/content — read-only content used by the frontend.

These endpoints return data in the same shape as the Phase 1 JSON files in
frontend/public/data/, so the frontend can swap from `fetch('/data/skills.json')`
to `fetch('/api/content/skills')` without any other changes.
"""

from __future__ import annotations

from flask import Blueprint, jsonify, request

from extensions import mongo

content_bp = Blueprint("content", __name__)


def _strip_id(doc: dict) -> dict:
    """Mongo `_id` -> `id` for the response."""
    if "_id" in doc:
        doc = dict(doc)
        doc["id"] = doc.pop("_id")
    return doc


@content_bp.get("/skills")
def list_skills():
    skills = list(mongo.db.skills.find({}))
    # Frontend expects a record keyed by id (matches skills.json shape).
    out = {s["_id"]: _strip_id(s) for s in skills}
    return jsonify(out), 200


@content_bp.get("/skills/<skill_id>")
def get_skill(skill_id: str):
    skill = mongo.db.skills.find_one({"_id": skill_id})
    if not skill:
        return jsonify(error="not_found"), 404
    return jsonify(_strip_id(skill)), 200


@content_bp.get("/careers")
def list_careers():
    careers = list(mongo.db.careers.find({}))
    return jsonify([_strip_id(c) for c in careers]), 200


@content_bp.get("/careers/<career_id>")
def get_career(career_id: str):
    career = mongo.db.careers.find_one({"_id": career_id})
    if not career:
        return jsonify(error="not_found"), 404
    return jsonify(_strip_id(career)), 200


@content_bp.get("/resources")
def list_resources():
    """
    Optional query params:
      skill_id=python      filter by skill
      lang=en|ur|multi     soft preference (only filters when explicitly set)
      provider=youtube     filter by provider
      free=true|false      filter free / paid
      include_blacklisted  include resources flagged by an admin (default: no)
    """
    q: dict = {}
    skill_id = request.args.get("skill_id")
    if skill_id:
        q["skill_id"] = skill_id

    provider = request.args.get("provider")
    if provider:
        q["provider"] = provider

    free = request.args.get("free")
    if free in {"true", "false"}:
        q["is_free"] = free == "true"

    if request.args.get("include_blacklisted") != "true":
        q["blacklisted"] = {"$ne": True}

    lang = request.args.get("lang")
    cursor = mongo.db.resources.find(q)
    docs = [_strip_id(r) for r in cursor]

    # Sort: when a language is requested, surface that language first.
    def _rank(r: dict) -> tuple:
        primary = 0
        if lang and lang != "multi":
            if r.get("language") == lang:
                primary = 0
            elif r.get("language") == "multi":
                primary = 1
            elif r.get("language") == "en":
                primary = 2
            else:
                primary = 3
        return (primary, -float(r.get("quality_score") or 0))

    docs.sort(key=_rank)
    return jsonify(docs), 200


@content_bp.get("/quizzes")
def list_quizzes():
    quizzes = list(mongo.db.quizzes.find({}))
    out = {q["_id"]: q.get("questions", []) for q in quizzes}
    return jsonify(out), 200


@content_bp.get("/quizzes/<skill_id>")
def get_quiz(skill_id: str):
    quiz = mongo.db.quizzes.find_one({"_id": skill_id})
    if not quiz:
        return jsonify(error="not_found"), 404
    return jsonify(skill_id=skill_id, questions=quiz.get("questions", [])), 200
