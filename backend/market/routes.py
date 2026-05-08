"""
/api/market — job market trends.

Reads from frontend/public/data/marketTrends.json. In a production system this
would be backed by a daily scraper hitting LinkedIn / Indeed / Rozee.pk; here
the dataset is curated and editable so the demo is reliable.
"""

from __future__ import annotations

import json
from pathlib import Path

from flask import Blueprint, current_app, jsonify, request

market_bp = Blueprint("market", __name__)

_cache: dict | None = None


def _load() -> dict:
    global _cache
    if _cache is not None:
        return _cache
    content_dir: Path = current_app.config["CONTENT_DIR"]
    with (content_dir / "marketTrends.json").open("r", encoding="utf-8") as fh:
        _cache = json.load(fh)
    return _cache


@market_bp.get("/overview")
def overview():
    """Aggregate stats: top growing careers, top trending skills, dataset metadata."""
    data = _load()
    careers = data["careers"]
    skills = data["skills"]

    top_growing_careers = sorted(
        ({"id": cid, **c} for cid, c in careers.items()),
        key=lambda c: -c["growth_5y"],
    )[:5]

    top_trending_skills = sorted(
        ({"id": sid, **s} for sid, s in skills.items()),
        key=lambda s: -s["trend_12m"],
    )[:8]

    declining_skills = sorted(
        ({"id": sid, **s} for sid, s in skills.items()),
        key=lambda s: s["trend_12m"],
    )[:5]

    return jsonify(
        as_of=data["as_of"],
        career_count=len(careers),
        skill_count=len(skills),
        top_growing_careers=top_growing_careers,
        top_trending_skills=top_trending_skills,
        declining_skills=declining_skills,
    ), 200


# The dataset uses short region codes; the API accepts the canonical names too.
_REGION_KEYS = {
    "global": "openings_global",
    "pakistan": "openings_pk",
    "pk": "openings_pk",
}


@market_bp.get("/careers")
def careers():
    data = _load()
    region = request.args.get("region", "global")
    openings_field = _REGION_KEYS.get(region, "openings_global")
    out = []
    for cid, c in data["careers"].items():
        out.append({
            "id": cid,
            "demand_index": c["demand_index"],
            "growth_5y": c["growth_5y"],
            "openings": c.get(openings_field, c.get("openings_global")),
            "salary_trend": c["salary_trend"],
            "remote_friendly": c.get("remote_friendly", 0.5),
            "outlook": c.get("outlook", "stable"),
        })
    return jsonify(out), 200


@market_bp.get("/careers/<career_id>")
def career_detail(career_id: str):
    data = _load()
    c = data["careers"].get(career_id)
    if not c:
        return jsonify(error="not_found"), 404
    return jsonify(id=career_id, **c), 200


@market_bp.get("/skills")
def skills():
    data = _load()
    out = sorted(
        ({"id": sid, **s} for sid, s in data["skills"].items()),
        key=lambda s: -s["demand_index"],
    )
    return jsonify(out), 200


@market_bp.post("/reset-cache")
def reset_cache():
    global _cache
    _cache = None
    return jsonify(ok=True), 200
