def _auth_headers(client):
    reg = client.post(
        "/api/auth/register",
        json={"name": "Admin", "email": "admin@test.com", "password": "secret123"},
    ).json
    return {"Authorization": f"Bearer {reg['access_token']}"}


def test_list_providers(client):
    r = client.get("/api/admin/providers")
    assert r.status_code == 200
    names = {p["name"] for p in r.json}
    assert {"youtube", "coursera", "digiskills", "freecodecamp"}.issubset(names)


def test_stats_requires_auth(client):
    r = client.get("/api/admin/stats")
    assert r.status_code == 401

    r = client.get("/api/admin/stats", headers=_auth_headers(client))
    assert r.status_code == 200
    assert r.json["users"] >= 1
    assert r.json["skills"] >= 1


def test_provider_refresh_inserts_resources(client):
    headers = _auth_headers(client)
    r = client.post(
        "/api/admin/providers/refresh",
        headers=headers,
        json={"providers": ["digiskills"], "skill_ids": ["python"]},
    )
    assert r.status_code == 200
    assert r.json["providers"]["digiskills"]["added"] >= 1
    # The inserted resource must be findable.
    listing = client.get("/api/content/resources?skill_id=python&lang=ur").json
    assert any(res["provider"] == "digiskills" for res in listing)


def test_provider_refresh_youtube_mock(client):
    headers = _auth_headers(client)
    r = client.post(
        "/api/admin/providers/refresh",
        headers=headers,
        json={"providers": ["youtube"], "skill_ids": ["python"]},
    )
    assert r.status_code == 200
    summary = r.json["providers"]["youtube"]
    assert summary["added"] >= 2  # mock returns EN + UR


def test_blacklist_resource(client):
    headers = _auth_headers(client)

    # Seed a resource via digiskills so we have something with a known id.
    client.post(
        "/api/admin/providers/refresh",
        headers=headers,
        json={"providers": ["digiskills"], "skill_ids": ["html-css"]},
    )
    listing = client.get("/api/content/resources?skill_id=html-css").json
    target = next((r for r in listing if r["provider"] == "digiskills"), None)
    assert target is not None

    # Blacklist it.
    r = client.patch(
        f"/api/admin/resources/{target['id']}/blacklist",
        headers=headers,
        json={"blacklisted": True},
    )
    assert r.status_code == 200

    # Default listing should now hide it.
    after = client.get("/api/content/resources?skill_id=html-css").json
    assert not any(r["id"] == target["id"] for r in after)

    # But include_blacklisted=true brings it back.
    after_admin = client.get("/api/content/resources?skill_id=html-css&include_blacklisted=true").json
    assert any(r["id"] == target["id"] for r in after_admin)


def test_blacklist_unknown_resource(client):
    r = client.patch(
        "/api/admin/resources/does-not-exist/blacklist",
        headers=_auth_headers(client),
        json={"blacklisted": True},
    )
    assert r.status_code == 404
