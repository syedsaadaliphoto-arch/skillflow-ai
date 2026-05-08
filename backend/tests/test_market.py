def test_market_overview(client):
    r = client.get("/api/market/overview")
    assert r.status_code == 200
    body = r.json
    assert body["career_count"] >= 20
    assert body["skill_count"] >= 50
    # Top growing should include AI-flavoured careers (high growth_5y).
    top_ids = {c["id"] for c in body["top_growing_careers"]}
    assert top_ids & {"genai-engineer", "ml-engineer", "prompt-engineer"}
    # Top trending skills must be sorted by trend_12m desc.
    trends = body["top_trending_skills"]
    for a, b in zip(trends, trends[1:]):
        assert a["trend_12m"] >= b["trend_12m"]


def test_market_careers(client):
    r = client.get("/api/market/careers")
    assert r.status_code == 200
    careers = r.json
    assert any(c["id"] == "data-scientist" for c in careers)
    ds = next(c for c in careers if c["id"] == "data-scientist")
    assert "salary_trend" in ds
    assert len(ds["salary_trend"]) == 5


def test_market_career_detail(client):
    r = client.get("/api/market/careers/genai-engineer")
    assert r.status_code == 200
    assert r.json["id"] == "genai-engineer"
    assert r.json["growth_5y"] >= 50  # AI roles boomed

    r404 = client.get("/api/market/careers/does-not-exist")
    assert r404.status_code == 404


def test_market_skills(client):
    r = client.get("/api/market/skills")
    assert r.status_code == 200
    skills = r.json
    # Sorted by demand_index desc.
    for a, b in zip(skills, skills[1:]):
        assert a["demand_index"] >= b["demand_index"]


def test_market_pakistan_region(client):
    r = client.get("/api/market/careers?region=pakistan")
    assert r.status_code == 200
    careers = r.json
    fe = next(c for c in careers if c["id"] == "frontend-dev")
    # Pakistan openings should differ from global.
    assert fe["openings"] != 320000  # the global value
