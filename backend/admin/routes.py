"""
/api/admin — admin operations.

Phase 3 ships these endpoints without an "admin role" check; Phase 4 will add
proper RBAC. For now any authenticated user can call them — this is intentional
so the supervisor demo doesn't need a bootstrap admin account.

Implements SRS FR-11 (system stats) and FR-12 (blacklist resources), plus a
provider-refresh endpoint that pulls from the YouTube/Coursera/DigiSkills/FCC
adapters and upserts into the resources collection.
"""

from __future__ import annotations

from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required

from extensions import mongo
from providers import PROVIDERS, get_provider

admin_bp = Blueprint("admin", __name__)


@admin_bp.get("/stats")
@jwt_required()
def stats():
    db = mongo.db
    return jsonify(
        users=db.users.count_documents({}),
        active_paths=db.learning_paths.count_documents({"status": "ACTIVE"}),
        completed_paths=db.learning_paths.count_documents({"status": "COMPLETED"}),
        total_modules=db.modules.count_documents({}),
        completed_modules=db.modules.count_documents({"status": "completed"}),
        skills=db.skills.count_documents({}),
        careers=db.careers.count_documents({}),
        resources=db.resources.count_documents({}),
        blacklisted_resources=db.resources.count_documents({"blacklisted": True}),
    ), 200


@admin_bp.patch("/resources/<resource_id>/blacklist")
@jwt_required()
def blacklist_resource(resource_id: str):
    """Body: { blacklisted: bool }. Default true."""
    body = request.get_json(silent=True) or {}
    flag = bool(body.get("blacklisted", True))
    res = mongo.db.resources.update_one({"_id": resource_id}, {"$set": {"blacklisted": flag}})
    if res.matched_count == 0:
        return jsonify(error="not_found"), 404
    return jsonify(ok=True, resource_id=resource_id, blacklisted=flag), 200


@admin_bp.get("/providers")
def list_providers():
    """Public — list available adapters and whether they have credentials configured."""
    return jsonify([
        {
            "name": name,
            "homepage": cls.homepage,
            "has_credentials": cls.has_credentials(),
        }
        for name, cls in PROVIDERS.items()
    ]), 200


@admin_bp.post("/providers/refresh")
@jwt_required()
def refresh_providers():
    """
    Body: { providers: [name], skill_ids: [skill_id] }
    For each (provider, skill_id) pair, fetch from the adapter and upsert into
    the resources collection. Returns a per-provider summary.

    If `providers` is omitted, all configured providers are run.
    If `skill_ids` is omitted, every skill in the catalog is refreshed.
    """
    body = request.get_json(silent=True) or {}
    requested_providers: list[str] = body.get("providers") or list(PROVIDERS.keys())
    requested_skills: list[str] = body.get("skill_ids") or [s["_id"] for s in mongo.db.skills.find({}, {"_id": 1})]

    summary: dict[str, dict] = {}
    for provider_name in requested_providers:
        provider = get_provider(provider_name)
        if not provider:
            summary[provider_name] = {"error": "unknown_provider"}
            continue
        added = 0
        updated = 0
        errors = 0
        for skill_id in requested_skills:
            try:
                docs = provider.fetch(skill_id)
            except Exception as exc:  # noqa: BLE001 - we want to surface to admin
                errors += 1
                summary[provider_name] = {**summary.get(provider_name, {}), "error": str(exc)[:120]}
                continue
            for doc in docs:
                existing = mongo.db.resources.find_one({"_id": doc["_id"]})
                mongo.db.resources.replace_one({"_id": doc["_id"]}, doc, upsert=True)
                if existing:
                    updated += 1
                else:
                    added += 1
        summary[provider_name] = {"added": added, "updated": updated, "errors": errors}

    return jsonify(
        skill_count=len(requested_skills),
        providers=summary,
    ), 200
