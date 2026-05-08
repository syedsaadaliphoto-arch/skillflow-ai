"""
/api/auth — register, login, current-user.

Passwords are bcrypt-hashed (NFR-03). Tokens are JWTs scoped per user.
The route layer trims/normalizes inputs so the database never sees `Email@FOO `.
"""

from __future__ import annotations

import re
import uuid
from datetime import datetime, timezone

import bcrypt
from flask import Blueprint, jsonify, request
from flask_jwt_extended import create_access_token, get_jwt_identity, jwt_required

from extensions import mongo

auth_bp = Blueprint("auth", __name__)

EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
MIN_PASSWORD_LEN = 6


def _public_user(doc: dict) -> dict:
    """Strip password hash before sending the user record back."""
    return {
        "id": doc["_id"],
        "name": doc["name"],
        "email": doc["email"],
        "preferred_language": doc.get("preferred_language", "en"),
        "target_career_id": doc.get("target_career_id"),
        "known_skill_ids": doc.get("known_skill_ids", []),
        "created_at": doc["created_at"].isoformat() if doc.get("created_at") else None,
    }


@auth_bp.post("/register")
def register():
    body = request.get_json(silent=True) or {}
    name = (body.get("name") or "").strip()
    email = (body.get("email") or "").strip().lower()
    password = body.get("password") or ""
    preferred_language = body.get("preferred_language", "en")

    if not name:
        return jsonify(error="invalid_name"), 400
    if not EMAIL_RE.match(email):
        return jsonify(error="invalid_email"), 400
    if len(password) < MIN_PASSWORD_LEN:
        return jsonify(error="weak_password"), 400
    if preferred_language not in {"en", "ur"}:
        preferred_language = "en"

    users = mongo.db.users
    if users.find_one({"email": email}):
        return jsonify(error="user_exists"), 409

    password_hash = bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
    user_id = str(uuid.uuid4())
    doc = {
        "_id": user_id,
        "name": name,
        "email": email,
        "password_hash": password_hash,
        "preferred_language": preferred_language,
        "known_skill_ids": [],
        "created_at": datetime.now(timezone.utc),
    }
    users.insert_one(doc)

    token = create_access_token(identity=user_id)
    return jsonify(access_token=token, user=_public_user(doc)), 201


@auth_bp.post("/login")
def login():
    body = request.get_json(silent=True) or {}
    email = (body.get("email") or "").strip().lower()
    password = body.get("password") or ""

    user = mongo.db.users.find_one({"email": email})
    if not user or not bcrypt.checkpw(password.encode("utf-8"), user["password_hash"].encode("utf-8")):
        return jsonify(error="invalid_credentials"), 401

    token = create_access_token(identity=user["_id"])
    return jsonify(access_token=token, user=_public_user(user)), 200


@auth_bp.get("/me")
@jwt_required()
def me():
    user_id = get_jwt_identity()
    user = mongo.db.users.find_one({"_id": user_id})
    if not user:
        return jsonify(error="not_found"), 404
    return jsonify(user=_public_user(user)), 200


@auth_bp.patch("/me")
@jwt_required()
def update_me():
    """Allow updating preferred_language, target_career_id, known_skill_ids."""
    user_id = get_jwt_identity()
    body = request.get_json(silent=True) or {}

    allowed = {"preferred_language", "target_career_id", "known_skill_ids", "name"}
    update = {k: v for k, v in body.items() if k in allowed}

    if not update:
        return jsonify(error="no_valid_fields"), 400

    if "preferred_language" in update and update["preferred_language"] not in {"en", "ur"}:
        update["preferred_language"] = "en"

    mongo.db.users.update_one({"_id": user_id}, {"$set": update})
    user = mongo.db.users.find_one({"_id": user_id})
    return jsonify(user=_public_user(user)), 200
