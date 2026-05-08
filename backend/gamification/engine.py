"""
Gamification engine — pure functions over a "stats" record.

The user document carries a `gamification` sub-document:
    {
      "xp": int,
      "level": int,
      "streak_days": int,
      "last_activity_date": "YYYY-MM-DD",
      "badges": [str],
      "events": [ {type, value, at} ]   # capped, for the activity feed
    }

Events are awarded by the backend whenever the client reports an action:
    - module_started, module_completed, quiz_passed, resource_clicked, daily_login

A level is just `floor(sqrt(xp / 100))` so leveling slows naturally.
"""

from __future__ import annotations

import math
from datetime import date, datetime, timezone
from typing import Iterable

# XP awarded per event type.
XP_TABLE: dict[str, int] = {
    "daily_login": 10,
    "module_started": 25,
    "module_completed": 100,
    "quiz_passed": 50,
    "quiz_perfect": 75,           # bonus on top of quiz_passed
    "resource_clicked": 5,
    "first_module": 50,           # bonus
    "career_chosen": 20,
}

# Capacity of the rolling activity log on the user document.
EVENT_LOG_CAP = 30

# Badge unlock conditions. Each function returns True when the user has earned that badge.
BADGE_RULES: dict[str, dict] = {
    "first_steps":       {"labelKey": "gam.badge.first_steps.label",       "descKey": "gam.badge.first_steps.desc",       "predicate": lambda s: s.get("modules_completed", 0) >= 1},
    "five_modules":      {"labelKey": "gam.badge.five_modules.label",      "descKey": "gam.badge.five_modules.desc",      "predicate": lambda s: s.get("modules_completed", 0) >= 5},
    "ten_modules":       {"labelKey": "gam.badge.ten_modules.label",       "descKey": "gam.badge.ten_modules.desc",       "predicate": lambda s: s.get("modules_completed", 0) >= 10},
    "perfect_score":     {"labelKey": "gam.badge.perfect_score.label",     "descKey": "gam.badge.perfect_score.desc",     "predicate": lambda s: s.get("perfect_quizzes", 0) >= 1},
    "week_streak":       {"labelKey": "gam.badge.week_streak.label",       "descKey": "gam.badge.week_streak.desc",       "predicate": lambda s: s.get("streak_days", 0) >= 7},
    "month_streak":      {"labelKey": "gam.badge.month_streak.label",      "descKey": "gam.badge.month_streak.desc",      "predicate": lambda s: s.get("streak_days", 0) >= 30},
    "polyglot":          {"labelKey": "gam.badge.polyglot.label",          "descKey": "gam.badge.polyglot.desc",          "predicate": lambda s: s.get("languages_used", 0) >= 2},
    "explorer":          {"labelKey": "gam.badge.explorer.label",          "descKey": "gam.badge.explorer.desc",          "predicate": lambda s: s.get("careers_explored", 0) >= 3},
    "halfway":           {"labelKey": "gam.badge.halfway.label",           "descKey": "gam.badge.halfway.desc",           "predicate": lambda s: float(s.get("progress_percent", 0)) >= 50.0},
    "completionist":     {"labelKey": "gam.badge.completionist.label",     "descKey": "gam.badge.completionist.desc",     "predicate": lambda s: float(s.get("progress_percent", 0)) >= 100.0},
}


def empty_stats() -> dict:
    return {
        "xp": 0,
        "level": 1,
        "streak_days": 0,
        "last_activity_date": None,
        "modules_completed": 0,
        "perfect_quizzes": 0,
        "languages_used": 0,
        "careers_explored": 0,
        "progress_percent": 0.0,
        "badges": [],
        "events": [],
    }


def level_from_xp(xp: int) -> int:
    return max(1, int(math.sqrt(xp / 100)) + 1)


def _today() -> date:
    return datetime.now(timezone.utc).date()


def _update_streak(stats: dict, today: date) -> None:
    last = stats.get("last_activity_date")
    if last is None:
        stats["streak_days"] = 1
    else:
        last_date = date.fromisoformat(last) if isinstance(last, str) else last
        diff = (today - last_date).days
        if diff == 0:
            pass  # already counted today
        elif diff == 1:
            stats["streak_days"] = int(stats.get("streak_days", 0)) + 1
        else:
            stats["streak_days"] = 1
    stats["last_activity_date"] = today.isoformat()


def apply_event(stats: dict, event_type: str, value: int = 1, *, meta: dict | None = None) -> dict:
    """
    Record an event, award XP, update streak, and recompute badges.
    Returns the updated stats dict (mutates in place too).
    """
    today = _today()
    _update_streak(stats, today)

    base_xp = XP_TABLE.get(event_type, 0) * value
    stats["xp"] = int(stats.get("xp", 0)) + base_xp

    # Update event-driven counters.
    if event_type == "module_completed":
        stats["modules_completed"] = int(stats.get("modules_completed", 0)) + value
    elif event_type == "quiz_perfect":
        stats["perfect_quizzes"] = int(stats.get("perfect_quizzes", 0)) + value
    elif event_type == "career_chosen":
        stats["careers_explored"] = int(stats.get("careers_explored", 0)) + 1

    if meta:
        if "languages_used" in meta:
            stats["languages_used"] = max(int(stats.get("languages_used", 0)), int(meta["languages_used"]))
        if "progress_percent" in meta:
            stats["progress_percent"] = float(meta["progress_percent"])

    stats["level"] = level_from_xp(stats["xp"])

    # Trim event log.
    events = list(stats.get("events", []))
    events.append({"type": event_type, "value": value, "at": datetime.now(timezone.utc).isoformat()})
    stats["events"] = events[-EVENT_LOG_CAP:]

    # Recompute badges.
    earned: set[str] = set(stats.get("badges", []))
    for badge_id, rule in BADGE_RULES.items():
        if rule["predicate"](stats):
            earned.add(badge_id)
    stats["badges"] = sorted(earned)
    return stats


def public_view(stats: dict) -> dict:
    """Stats payload the client renders. Adds derived fields."""
    badges_earned = stats.get("badges", [])
    return {
        "xp": stats.get("xp", 0),
        "level": stats.get("level", 1),
        "streak_days": stats.get("streak_days", 0),
        "modules_completed": stats.get("modules_completed", 0),
        "perfect_quizzes": stats.get("perfect_quizzes", 0),
        "progress_percent": stats.get("progress_percent", 0.0),
        "badges": [
            {
                "id": badge_id,
                "labelKey": rule["labelKey"],
                "descKey": rule["descKey"],
                "earned": badge_id in badges_earned,
            }
            for badge_id, rule in BADGE_RULES.items()
        ],
        "events": list(reversed(stats.get("events", [])))[:10],
    }
