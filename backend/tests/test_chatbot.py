def test_get_config(client):
    r = client.get("/api/chat/config")
    assert r.status_code == 200
    assert "questions" in r.json
    assert any(q["id"] == "interests" for q in r.json["questions"])
    assert "career_affinities" in r.json


def test_first_step_is_first_question(client):
    r = client.post("/api/chat", json={"answers": {}})
    assert r.status_code == 200
    assert r.json["type"] == "question"
    assert r.json["question"]["id"] == "interests"


def test_partial_answers_advance_to_next_question(client):
    r = client.post("/api/chat", json={"answers": {"interests": ["data", "ai"]}})
    assert r.status_code == 200
    assert r.json["type"] == "question"
    assert r.json["question"]["id"] == "goal"


def test_full_answers_yield_recommendations(client):
    """A user who likes data/AI, wants high salary, intensive hours, pro level
    should get an AI-flavoured recommendation in the top 3."""
    r = client.post(
        "/api/chat",
        json={
            "answers": {
                "interests": ["ai", "data"],
                "goal": "salary",
                "workstyle": "solo",
                "experience": "pro",
                "hours": "intensive",
            }
        },
    )
    assert r.status_code == 200
    assert r.json["type"] == "recommendations"
    recs = r.json["recommendations"]
    assert len(recs) == 3
    top_career = recs[0]["career_id"]
    assert top_career in {"ml-engineer", "data-scientist", "genai-engineer", "cv-engineer", "nlp-specialist"}
    assert recs[0]["match_percent"] == 100.0
    # Each recommendation must include matching tags.
    assert recs[0]["matching_tags"]


def test_design_path_recommends_designer_or_frontend(client):
    r = client.post(
        "/api/chat",
        json={
            "answers": {
                "interests": ["design", "web"],
                "goal": "freelance",
                "workstyle": "collab",
                "experience": "beginner",
                "hours": "steady",
            }
        },
    )
    assert r.status_code == 200
    top = {rec["career_id"] for rec in r.json["recommendations"][:3]}
    assert top & {"ui-ux-designer", "frontend-dev", "mern-dev"}


def test_invalid_payload(client):
    r = client.post("/api/chat", json={"answers": "not-a-dict"})
    assert r.status_code == 400
