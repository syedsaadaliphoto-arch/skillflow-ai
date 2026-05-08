from gamification.engine import apply_event, empty_stats, level_from_xp


def _auth(client):
    reg = client.post(
        "/api/auth/register",
        json={"name": "Player", "email": "p@test.com", "password": "secret123"},
    ).json
    return {"Authorization": f"Bearer {reg['access_token']}"}


def test_apply_event_awards_xp_and_streak():
    stats = empty_stats()
    apply_event(stats, "module_completed")
    assert stats["xp"] == 100
    assert stats["streak_days"] == 1
    assert stats["modules_completed"] == 1
    # `first_steps` badge should fire after 1 module.
    assert "first_steps" in stats["badges"]


def test_levels_increase_with_xp():
    assert level_from_xp(0) == 1
    assert level_from_xp(100) >= 2
    # Should be monotonic.
    prev = 0
    for xp in (0, 100, 400, 1000, 5000):
        cur = level_from_xp(xp)
        assert cur >= prev
        prev = cur


def test_perfect_quiz_unlocks_badge():
    stats = empty_stats()
    apply_event(stats, "quiz_passed")
    apply_event(stats, "quiz_perfect")
    assert "perfect_score" in stats["badges"]


def test_progress_meta_updates_completionist():
    stats = empty_stats()
    apply_event(stats, "module_completed", meta={"progress_percent": 100})
    assert stats["progress_percent"] == 100.0
    assert "halfway" in stats["badges"]
    assert "completionist" in stats["badges"]


def test_endpoint_requires_auth(client):
    assert client.get("/api/gamification/me").status_code == 401
    assert client.post("/api/gamification/event", json={"type": "module_completed"}).status_code == 401


def test_endpoint_records_event(client):
    headers = _auth(client)
    r = client.post(
        "/api/gamification/event",
        headers=headers,
        json={"type": "module_completed"},
    )
    assert r.status_code == 200
    body = r.json
    assert body["xp"] == 100
    assert body["streak_days"] == 1

    me = client.get("/api/gamification/me", headers=headers).json
    assert me["xp"] == 100
    assert any(b["id"] == "first_steps" and b["earned"] for b in me["badges"])


def test_endpoint_rejects_unknown_event(client):
    headers = _auth(client)
    r = client.post("/api/gamification/event", headers=headers, json={"type": "lol"})
    assert r.status_code == 400
