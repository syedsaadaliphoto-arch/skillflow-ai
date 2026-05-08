def test_register_login_me_flow(client):
    r = client.post(
        "/api/auth/register",
        json={"name": "Ahmed Khan", "email": "ahmed@example.com", "password": "secret123", "preferred_language": "ur"},
    )
    assert r.status_code == 201, r.json
    token = r.json["access_token"]
    assert r.json["user"]["preferred_language"] == "ur"

    # Duplicate email rejected.
    r2 = client.post(
        "/api/auth/register",
        json={"name": "Other", "email": "ahmed@example.com", "password": "secret123"},
    )
    assert r2.status_code == 409

    # Login round-trip.
    r3 = client.post(
        "/api/auth/login",
        json={"email": "ahmed@example.com", "password": "secret123"},
    )
    assert r3.status_code == 200
    assert r3.json["user"]["email"] == "ahmed@example.com"

    # Wrong password.
    r4 = client.post(
        "/api/auth/login",
        json={"email": "ahmed@example.com", "password": "WRONG"},
    )
    assert r4.status_code == 401

    # /me requires JWT.
    r5 = client.get("/api/auth/me")
    assert r5.status_code == 401

    r6 = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert r6.status_code == 200
    assert r6.json["user"]["email"] == "ahmed@example.com"


def test_register_validates_input(client):
    r = client.post("/api/auth/register", json={"name": "", "email": "bad", "password": "x"})
    assert r.status_code == 400


def test_patch_me_updates_known_skills(client):
    reg = client.post(
        "/api/auth/register",
        json={"name": "Test", "email": "t@example.com", "password": "secret123"},
    ).json
    token = reg["access_token"]

    r = client.patch(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {token}"},
        json={"known_skill_ids": ["python", "sql"], "preferred_language": "ur"},
    )
    assert r.status_code == 200
    assert r.json["user"]["known_skill_ids"] == ["python", "sql"]
    assert r.json["user"]["preferred_language"] == "ur"
