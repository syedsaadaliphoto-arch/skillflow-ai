"""
Skill-gap engine.

Mirrors the frontend `lib/content.ts:analyzeSkillGap` so the API and the
client-side fallback produce identical roadmaps. Pure functions, no Flask
context — easy to unit test.
"""

from __future__ import annotations

import math
from typing import Iterable


def analyze_skill_gap(
    skills: dict[str, dict],
    careers: Iterable[dict],
    career_id: str,
    known_skill_ids: list[str],
) -> dict:
    """
    Args:
        skills: skill_id -> skill doc (must include `prerequisites`, `estimatedHours`)
        careers: iterable of career docs (must include `id`, `requiredSkills`)
        career_id: target career
        known_skill_ids: skills the user already has

    Returns:
        {
          career_id, known_skill_ids, missing_skill_ids, total_hours,
          completion_percentage, modules: [{ id, week_number, skill_id,
          status, sequence_order, resource_ids: [] }]
        }
    """
    career = next((c for c in careers if c.get("id") == career_id or c.get("_id") == career_id), None)
    if not career:
        return {
            "career_id": career_id,
            "known_skill_ids": list(known_skill_ids),
            "missing_skill_ids": [],
            "total_hours": 0,
            "completion_percentage": 100,
            "modules": [],
        }

    required: list[str] = career.get("requiredSkills", [])
    known_set = set(known_skill_ids)
    known_against_required = [s for s in required if s in known_set]
    missing = [s for s in required if s not in known_set]

    # Topological order — prerequisites first.
    ordered: list[str] = []
    visited: set[str] = set(known_skill_ids)

    def visit(skill_id: str) -> None:
        if skill_id in visited:
            return
        node = skills.get(skill_id)
        if not node:
            return
        for pre in node.get("prerequisites", []):
            if pre in missing:
                visit(pre)
        if skill_id not in visited:
            ordered.append(skill_id)
            visited.add(skill_id)

    for s in missing:
        visit(s)

    total_hours = sum(int(skills.get(s, {}).get("estimatedHours") or 0) for s in ordered)

    week = 1
    modules: list[dict] = []
    for idx, skill_id in enumerate(ordered):
        node = skills.get(skill_id, {})
        hours = int(node.get("estimatedHours") or 0)
        modules.append({
            "id": f"module-{idx + 1}",
            "sequence_order": idx + 1,
            "week_number": week,
            "skill_id": skill_id,
            "status": "available" if idx == 0 else "locked",
            "is_remedial": False,
            "last_quiz_score": None,
        })
        week += max(1, math.ceil(hours / 10))

    completion = 100 if not required else round(len(known_against_required) / len(required) * 100)

    return {
        "career_id": career_id,
        "known_skill_ids": known_against_required,
        "missing_skill_ids": ordered,
        "total_hours": total_hours,
        "completion_percentage": completion,
        "modules": modules,
    }
