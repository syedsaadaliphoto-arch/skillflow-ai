from analysis.engine import analyze_skill_gap


def test_engine_orders_prerequisites_first():
    skills = {
        "python": {"_id": "python", "estimatedHours": 40, "prerequisites": []},
        "stats": {"_id": "stats", "estimatedHours": 50, "prerequisites": []},
        "ml": {"_id": "ml", "estimatedHours": 60, "prerequisites": ["python", "stats"]},
    }
    careers = [{"id": "ds", "requiredSkills": ["python", "stats", "ml"]}]
    result = analyze_skill_gap(skills, careers, "ds", [])

    assert result["completion_percentage"] == 0
    assert result["total_hours"] == 150
    # ML must appear after both prereqs.
    order = result["missing_skill_ids"]
    assert order.index("python") < order.index("ml")
    assert order.index("stats") < order.index("ml")
    assert result["modules"][0]["status"] == "available"
    assert all(m["status"] == "locked" for m in result["modules"][1:])


def test_engine_handles_known_skills():
    skills = {
        "a": {"_id": "a", "estimatedHours": 10, "prerequisites": []},
        "b": {"_id": "b", "estimatedHours": 10, "prerequisites": []},
    }
    careers = [{"id": "c", "requiredSkills": ["a", "b"]}]
    result = analyze_skill_gap(skills, careers, "c", ["a"])
    assert result["completion_percentage"] == 50
    assert result["missing_skill_ids"] == ["b"]


def test_skill_gap_route(client):
    r = client.post(
        "/api/analysis/skill-gap",
        json={"career_id": "data-scientist", "known_skill_ids": ["python"]},
    )
    assert r.status_code == 200
    body = r.json
    assert body["career_id"] == "data-scientist"
    assert body["completion_percentage"] == 25  # 1 of 4
    assert "machine-learning" in body["missing_skill_ids"]


def test_skill_gap_route_validates(client):
    r = client.post("/api/analysis/skill-gap", json={})
    assert r.status_code == 400


def test_save_path_requires_auth(client):
    r = client.post(
        "/api/analysis/learning-paths",
        json={"career_id": "data-scientist", "known_skill_ids": []},
    )
    assert r.status_code == 401


def test_save_and_fetch_active_path(client):
    reg = client.post(
        "/api/auth/register",
        json={"name": "Test", "email": "u@example.com", "password": "secret123"},
    ).json
    token = reg["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    save = client.post(
        "/api/analysis/learning-paths",
        headers=headers,
        json={"career_id": "data-scientist", "known_skill_ids": ["python"]},
    )
    assert save.status_code == 201
    assert save.json["path_id"]

    active = client.get("/api/analysis/learning-paths/active", headers=headers)
    assert active.status_code == 200
    assert active.json["career_id"] == "data-scientist"
    assert active.json["modules"]
    assert active.json["modules"][0]["status"] == "available"


def test_content_endpoints(client):
    r = client.get("/api/content/skills")
    assert r.status_code == 200
    assert "python" in r.json

    r = client.get("/api/content/careers")
    assert r.status_code == 200
    assert any(c["id"] == "data-scientist" for c in r.json)

    # Language filter surfaces Urdu first.
    r = client.get("/api/content/resources?skill_id=python&lang=ur")
    assert r.status_code == 200
    assert r.json[0]["language"] == "ur"

    r = client.get("/api/content/quizzes/python")
    assert r.status_code == 200
    assert r.json["questions"]


def test_health(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json["status"] == "ok"
