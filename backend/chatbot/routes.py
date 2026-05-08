"""
/api/chat — career-counselor chatbot.

Stateless: the client sends its full answer history; the server replies with
the next step (a question, or final recommendations).

Phase 3 implementation is rule-based for reliability. Phase 4 can swap to an
LLM by replacing `counselor.next_step` — the rule-based scoring will remain as
a sanity check / fallback.
"""

from __future__ import annotations

from flask import Blueprint, current_app, jsonify, request

from chatbot.counselor import load_counselor_config, next_step

chat_bp = Blueprint("chat", __name__)

_config_cache: dict | None = None


def _config() -> dict:
    global _config_cache
    if _config_cache is None:
        _config_cache = load_counselor_config(current_app.config["CONTENT_DIR"])
    return _config_cache


@chat_bp.get("/config")
def get_config():
    """Return the question/affinity config so the frontend can mirror the engine offline."""
    return jsonify(_config()), 200


@chat_bp.post("")
def chat():
    """
    Body: { answers: { question_id: option_id_or_array } }
    Returns: { type: 'question'|'recommendations', ... }
    """
    body = request.get_json(silent=True) or {}
    answers = body.get("answers") or {}
    if not isinstance(answers, dict):
        return jsonify(error="answers_must_be_object"), 400
    return jsonify(next_step(_config(), answers)), 200


@chat_bp.post("/reset-cache")
def reset_cache():
    """Dev helper: re-read counselor.json without restarting the server."""
    global _config_cache
    _config_cache = None
    return jsonify(ok=True), 200
