"""
Career-counselor engine.

Pure-Python state machine + scoring. The frontend mirrors this in TypeScript so
the UI works offline; the API is the canonical implementation.

Design:
  - Questions are loaded from counselor.json (shared with the frontend).
  - The "session" is stateless from the server's perspective: the client sends
    its full answer history, and the server replies with the next question or
    the final recommendations. This means we don't need to manage chat sessions
    in Mongo for Phase 3.
  - Phase 4+ can swap this for an LLM by replacing `next_step` only — the
    scoring logic stays as a fallback / sanity check.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Iterable

# How many top recommendations the counselor returns at the end.
TOP_N = 3


def load_counselor_config(content_dir: Path) -> dict[str, Any]:
    with (content_dir / "counselor.json").open("r", encoding="utf-8") as fh:
        return json.load(fh)


def _accumulate_tags(
    config: dict[str, Any],
    answers: dict[str, list[str] | str],
) -> dict[str, float]:
    """
    Walk through what the user has answered and build a tag profile.
    Single-select answers are strings; multi-selects are lists.
    """
    tag_scores: dict[str, float] = {}
    by_question = {q["id"]: q for q in config["questions"]}

    for question_id, answer in answers.items():
        question = by_question.get(question_id)
        if not question:
            continue
        selected_ids: list[str] = list(answer) if isinstance(answer, list) else [answer]
        for selected in selected_ids:
            opt = next((o for o in question["options"] if o["id"] == selected), None)
            if not opt:
                continue
            for tag, weight in opt.get("tags", {}).items():
                tag_scores[tag] = tag_scores.get(tag, 0.0) + float(weight)
    return tag_scores


def _rank_careers(
    config: dict[str, Any],
    tag_scores: dict[str, float],
) -> list[tuple[str, float, list[str]]]:
    """
    Returns list of (career_id, score, top_matching_tags) sorted by score desc.
    """
    affinities: dict[str, dict[str, float]] = config["career_affinities"]
    ranked: list[tuple[str, float, list[str]]] = []
    for career_id, weights in affinities.items():
        score = 0.0
        contributing: list[tuple[str, float]] = []
        for tag, w in weights.items():
            user_signal = tag_scores.get(tag, 0.0)
            if user_signal:
                contribution = user_signal * w
                score += contribution
                contributing.append((tag, contribution))
        contributing.sort(key=lambda kv: -kv[1])
        ranked.append((career_id, score, [t for t, _ in contributing[:3]]))
    ranked.sort(key=lambda r: -r[1])
    return ranked


def next_step(
    config: dict[str, Any],
    answers: dict[str, list[str] | str],
) -> dict[str, Any]:
    """
    Given what the user has answered so far, return either:
      - { type: 'question', question: <next question dict> }
      - { type: 'recommendations', recommendations: [{career_id, score, why}, ...] }
    """
    questions: Iterable[dict[str, Any]] = config["questions"]

    # Find the first unanswered question.
    for question in questions:
        if question["id"] not in answers:
            return {"type": "question", "question": question}

    # All questions answered → produce recommendations.
    tag_scores = _accumulate_tags(config, answers)
    ranked = _rank_careers(config, tag_scores)
    top = ranked[:TOP_N]

    # Normalize scores to 0..100 for display.
    max_score = top[0][1] if top else 1.0
    if max_score <= 0:
        max_score = 1.0
    recommendations = [
        {
            "career_id": cid,
            "score": round(s, 3),
            "match_percent": round(s / max_score * 100, 1),
            "matching_tags": tags,
        }
        for cid, s, tags in top
    ]
    return {
        "type": "recommendations",
        "recommendations": recommendations,
        "tag_profile": tag_scores,
    }
