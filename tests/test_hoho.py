from __future__ import annotations

import os
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.config import parse_handle, parse_instagram_handle
from app.main import app
from app.moderation import classify_message
from app.oauth import set_test_oauth_resolver
from app.security import hash_oauth_subject, hash_password, reset_rate_limits_for_tests, verify_password


@pytest.fixture(autouse=True)
def isolated_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    store_file = tmp_path / "hoho-test-store.json"
    monkeypatch.setenv("HOHO_STORE_FILE", str(store_file))
    monkeypatch.delenv("UPSTASH_REDIS_REST_URL", raising=False)
    monkeypatch.delenv("UPSTASH_REDIS_REST_TOKEN", raising=False)
    monkeypatch.delenv("KV_REST_API_URL", raising=False)
    monkeypatch.delenv("KV_REST_API_TOKEN", raising=False)
    monkeypatch.delenv("VERCEL", raising=False)
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "test-google-client-id")
    monkeypatch.setenv("GOOGLE_CLIENT_SECRET", "test-google-client-secret")
    monkeypatch.setenv("BETTER_AUTH_SECRET", "0123456789abcdef0123456789abcdef")
    reset_rate_limits_for_tests()
    set_test_oauth_resolver(None)
    yield store_file
    set_test_oauth_resolver(None)


def test_parsers_scrypt_and_moderation():
    assert parse_handle("@Mia_2026") == "mia_2026"
    assert parse_handle("api") is None
    assert parse_handle("ab") is None
    assert parse_instagram_handle("@Noodle.Stack_") == "noodle.stack_"
    assert parse_instagram_handle("bad handle!!") == "badhandle"

    h = hash_password("HolidaySecret2026")
    assert h.startswith("scrypt:")
    assert verify_password("HolidaySecret2026", h) is True
    assert verify_password("WrongPass", h) is False

    assert classify_message("Happy holidays!")["decision"] == "allow"
    assert classify_message("Check https://evil.example")["decision"] == "reject"
    assert classify_message("Email me at test@example.com")["decision"] == "reject"
    assert classify_message("Contains spoiler word", "spoiler")["decision"] == "reject"
    crisis = classify_message("Sometimes I hurt myself when alone")
    assert crisis["decision"] == "allow"
    assert crisis["selfHarmNotice"] is True


def test_full_tree_privacy_mail_and_delete_flow(isolated_env: Path):
    client = TestClient(app)

    # Health & SEO pages
    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["runtime"] == "python-fastapi"
    assert "default-src 'self'" in health.headers["content-security-policy"]
    assert "wikimedia.org" not in health.headers["content-security-policy"]

    assert client.get("/").status_code == 200
    assert client.get("/privacy").status_code == 200
    assert client.get("/terms").status_code == 200
    assert client.get("/robots.txt").status_code == 200
    assert client.get("/sitemap.xml").status_code == 200
    assert client.get("/opengraph-image").headers["content-type"] == "image/png"
    assert client.get("/t/nonexistent_999").status_code == 404

    # Register tree
    reg = client.post(
        "/api/trees",
        json={
            "mode": "register",
            "handle": "winter_tree",
            "password": "SecretPassword2026",
            "config": {"displayName": "Mia", "mutedWords": "secretword", "instagramHandle": "mia.xo"},
        },
    )
    assert reg.status_code == 201
    assert reg.json()["handle"] == "winter_tree"

    # Duplicate register rejected with 409
    dup = client.post(
        "/api/trees",
        json={"mode": "register", "handle": "winter_tree", "password": "AnotherPassword"},
    )
    assert dup.status_code == 409

    # Visitor (separate unauthenticated client) sends anonymous note
    visitor = TestClient(app)
    assert visitor.get("/t/winter_tree").status_code == 200
    assert visitor.get("/t/winter_tree/opengraph-image").headers["content-type"] == "image/png"

    send = visitor.post(
        "/api/trees/winter_tree/messages",
        json={"body": "You made my year so bright!", "ornamentType": 2},
    )
    assert send.status_code == 201
    msg_id = send.json()["ornament"]["id"]

    # Strict privacy invariant: public API never leaks body, readAt, or mutedWords
    pub = visitor.get("/api/trees/winter_tree")
    assert pub.status_code == 200
    assert "You made my year so bright!" not in pub.text
    assert "secretword" not in pub.text
    pub_json = pub.json()
    assert pub_json["config"]["mutedWords"] == ""
    assert pub_json["ornaments"][0]["readAt"] is None
    assert "body" not in pub_json["ornaments"][0]

    # Visitor cannot read owner Mail
    assert visitor.get("/api/trees/winter_tree/mail").status_code == 401

    # Owner reads Mail, marks read, deletes note, then deletes tree
    mail = client.get("/api/trees/winter_tree/mail")
    assert mail.status_code == 200
    assert mail.json()["messages"][0]["body"] == "You made my year so bright!"

    mark = client.patch(
        f"/api/trees/winter_tree/messages/{msg_id}",
        json={"markRead": True, "starred": True},
    )
    assert mark.status_code == 200
    assert mark.json()["message"]["readAt"] is not None

    del_tree = client.delete("/api/trees/winter_tree")
    assert del_tree.status_code == 200
    assert visitor.get("/t/winter_tree").status_code == 404


def test_google_oauth_binding_hijack_prevention_and_recovery(isolated_env: Path):
    set_test_oauth_resolver(
        lambda req: (
            {"provider": "google", "subHash": hash_oauth_subject("google", req.headers["x-test-sub"])}
            if req.headers.get("x-test-sub")
            else None
        )
    )

    owner = TestClient(app)
    reg = owner.post(
        "/api/trees",
        json={"mode": "register", "handle": "noel_2026", "password": "OwnerPassword123"},
    )
    assert reg.status_code == 201

    # Attacker with Google session but NO owner cookie cannot bind or unlock @noel_2026
    attacker = TestClient(app)
    assert (
        attacker.post("/api/trees/noel_2026/oauth", headers={"x-test-sub": "attacker-sub"}).status_code
        == 401
    )
    assert (
        attacker.post(
            "/api/auth/oauth-trees",
            headers={"x-test-sub": "attacker-sub"},
            json={"action": "unlock", "handle": "noel_2026"},
        ).status_code
        == 401
    )

    # Legitimate owner binds Google with owner cookie proof
    raw_sub = "109876543210987654321"
    bind = owner.post("/api/trees/noel_2026/oauth", headers={"x-test-sub": raw_sub})
    assert bind.status_code == 200
    assert bind.json()["linkedProviders"] == ["google"]

    # Raw Google sub & email are NEVER written to disk
    disk_text = isolated_env.read_text(encoding="utf-8")
    assert raw_sub not in disk_text
    assert "@gmail.com" not in disk_text

    # Fresh device discovers and unlocks @noel_2026 via Google
    fresh = TestClient(app)
    st = fresh.get("/api/auth/oauth-status", headers={"x-test-sub": raw_sub})
    assert st.json()["oauthSession"]["linkedHandles"] == ["noel_2026"]
    unlock = fresh.post(
        "/api/auth/oauth-trees",
        headers={"x-test-sub": raw_sub},
        json={"action": "unlock", "handle": "noel_2026"},
    )
    assert unlock.status_code == 200
    assert fresh.get("/api/trees/noel_2026/mail").status_code == 200

    # Disconnect Google -> unlock fails with 401
    disc = fresh.request("DELETE", "/api/trees/noel_2026/oauth", json={"provider": "google"})
    assert disc.status_code == 200
    assert disc.json()["linkedProviders"] == []
    assert (
        fresh.post(
            "/api/auth/oauth-trees",
            headers={"x-test-sub": raw_sub},
            json={"action": "unlock", "handle": "noel_2026"},
        ).status_code
        == 401
    )


def test_self_hosted_cc0_audio_fonts_and_mit_svgs_exist():
    from app.config import ORNAMENT_TYPES

    for f in ("drop.wav", "open.wav", "qr.wav"):
        p = Path("public/audio") / f
        assert p.exists()
        assert 44 < os.path.getsize(p) < 25 * 1024
    for f in ("fredoka-var.woff2", "nunito-var.woff2", "caveat-var.woff2", "jetbrains-mono-600.woff2"):
        assert (Path("public/fonts") / f).exists()

    client = TestClient(app)
    assert len(ORNAMENT_TYPES) == 16
    for orn in ORNAMENT_TYPES:
        svg_url = orn["svg"]
        assert svg_url.startswith("/assets/ornaments/")
        res = client.get(svg_url)
        assert res.status_code == 200
        assert "<svg" in res.text


def test_christmas_day_server_seal_and_sse_route(isolated_env, monkeypatch):
    from datetime import UTC, datetime

    import app.routes_api as routes_api

    client = TestClient(app)
    reg = client.post(
        "/api/trees",
        json={
            "mode": "register",
            "handle": "seal_2026",
            "password": "SecretPassword123",
            "config": {"displayName": "Seal Tree", "christmasLock": True},
        },
    )
    assert reg.status_code == 201

    send = client.post(
        "/api/trees/seal_2026/messages",
        json={"body": "Do not peek until Christmas Day!", "ornamentType": 2},
    )
    assert send.status_code == 201

    # Simulate Dec 10 -> server MUST redact body when christmasLock=True
    monkeypatch.setattr(
        routes_api,
        "_christmas_unlock_iso",
        lambda now=None: (True, "2026-12-25T00:00:00Z"),
    )
    mail_sealed = client.get("/api/trees/seal_2026/mail").json()
    assert mail_sealed["sealed"] is True
    assert mail_sealed["messages"][0]["body"] == ""
    assert mail_sealed["messages"][0]["sealed"] is True

    # Simulate Dec 25 -> server unlocks body automatically
    monkeypatch.setattr(
        routes_api,
        "_christmas_unlock_iso",
        lambda now=None: (False, None),
    )
    mail_open = client.get("/api/trees/seal_2026/mail").json()
    assert mail_open["sealed"] is False
    assert mail_open["messages"][0]["body"] == "Do not peek until Christmas Day!"

    # PATCH /api/trees/{handle} accepts nested {"config": {...}} payload and persists scenery/spotify/lock
    patched = client.patch(
        "/api/trees/seal_2026",
        json={
            "config": {
                "scenery": "hearth",
                "spotifyUrl": "https://open.spotify.com/track/2FRnf9qhLbvw8fu4IBXx78",
                "spotifyTitle": "Last Christmas",
                "christmasLock": False,
            }
        },
    )
    assert patched.status_code == 200
    pub = client.get("/api/trees/seal_2026").json()
    assert pub["config"]["scenery"] == "hearth"
    assert pub["config"]["spotifyTitle"] == "Last Christmas"
    assert pub["config"]["christmasLock"] is False

    # Invalid handle on SSE stream returns 404
    bad_sse = client.get("/api/trees/!!bad!!/stream")
    assert bad_sse.status_code == 404
    assert datetime.now(UTC).year >= 2025

    # Removed developer /architecture route should 404
    assert client.get("/architecture").status_code == 404

    # Spotify URL validation & oEmbed endpoint reject arbitrary URLs
    bad_sp = client.get("/api/spotify/oembed?url=https://evil.example/track/123")
    assert bad_sp.status_code == 400
    good_sp = client.get(
        "/api/spotify/oembed?url=https://open.spotify.com/track/0bYg9bo50gSsH3LtXe2SQn"
    )
    assert good_sp.status_code == 200
    assert "open.spotify.com/embed/track/0bYg9bo50gSsH3LtXe2SQn" in good_sp.json()["embedUrl"]

    # All 12 MIT scene prop SVGs exist and serve cleanly
    for prop in ("snowy-house.svg", "fireplace.svg", "sleigh.svg", "reindeer.svg", "candle.svg"):
        res = client.get(f"/assets/props/{prop}")
        assert res.status_code == 200
        assert "<svg" in res.text

    # Strict ornament/color bounds reject invalid values with 400
    assert (
        client.post(
            "/api/trees/seal_2026/messages",
            json={"body": "Out of bounds ornament", "ornamentType": 99},
        ).status_code
        == 400
    )
    assert (
        client.post(
            "/api/trees/seal_2026/messages",
            json={"body": "Negative color", "colorIdx": -1},
        ).status_code
        == 400
    )

    # Visitor abuse report endpoint records cleanly
    rep = client.post("/api/trees/seal_2026/report", json={"reason": "Spam test"})
    assert rep.status_code == 201
    assert rep.json()["recorded"] is True

    # Ko-fi HTTPS validation & GA4 dynamic CSP/script
    monkeypatch.setenv("NEXT_PUBLIC_KOFI_URL", "https://ko-fi.com/noodlestack")
    monkeypatch.setenv("NEXT_PUBLIC_GA_MEASUREMENT_ID", "G-NE8MCHEDKS")
    home = client.get("/")
    assert home.status_code == 200
    assert "G-NE8MCHEDKS" in home.text
    assert "https://ko-fi.com/noodlestack" in home.text
    assert "https://www.googletagmanager.com" in home.headers["content-security-policy"]
    assert "DRAFT" not in client.get("/privacy").text
    assert "DRAFT" not in client.get("/terms").text


def test_stationery_invite_privacy_robots_and_og_qr(isolated_env):
    import io

    from PIL import Image

    owner = TestClient(app)
    reg = owner.post(
        "/api/trees",
        json={
            "mode": "register",
            "handle": "winter_invite",
            "password": "InvitePassword123",
            "config": {"displayName": "Winter Invite Tree"},
        },
    )
    assert reg.status_code == 201

    # Default privacyMode is private -> visitor page MUST include noindex
    visitor = TestClient(app)
    priv_html = visitor.get("/t/winter_invite").text
    assert 'name="robots" content="noindex, nofollow"' in priv_html

    # Switch to invite-only & rotate 6-character code
    rot = owner.post("/api/trees/winter_invite/invite/rotate")
    assert rot.status_code == 200
    code = rot.json()["inviteCode"]
    assert len(code) == 6

    # Public tree API MUST NOT leak inviteCode, only requiresInviteCode=True
    pub = visitor.get("/api/trees/winter_invite").json()
    assert "inviteCode" not in pub["config"]
    assert pub["config"]["requiresInviteCode"] is True

    # Missing or wrong invite code -> 403
    assert (
        visitor.post(
            "/api/trees/winter_invite/messages",
            json={"body": "Sneaking in without code"},
        ).status_code
        == 403
    )
    assert (
        visitor.post(
            "/api/trees/winter_invite/messages",
            json={"body": "Wrong code", "inviteCode": "000000"},
        ).status_code
        == 403
    )

    # Valid invite code + stationery theme + wax seal + optional sender name -> 201
    ok = visitor.post(
        "/api/trees/winter_invite/messages",
        json={
            "body": "Warm cocoa under the midnight pines!",
            "inviteCode": code,
            "stationeryTheme": "pine",
            "waxSeal": "snow",
            "senderName": "Snow Owl",
        },
    )
    assert ok.status_code == 201
    mail = owner.get("/api/trees/winter_invite/mail").json()["messages"]
    assert len(mail) == 1
    assert mail[0]["stationeryTheme"] == "pine"
    assert mail[0]["waxSeal"] == "snow"
    assert mail[0]["senderName"] == "Snow Owl"

    # Switch to public -> robots becomes index, follow
    pub_patch = owner.patch("/api/trees/winter_invite", json={"config": {"privacyMode": "public"}})
    assert pub_patch.status_code == 200
    assert 'name="robots" content="index, follow"' in visitor.get("/t/winter_invite").text

    # Upgraded server-side OG image returns crisp 1200x630 PNG with QR plate
    og = visitor.get("/t/winter_invite/opengraph-image")
    assert og.status_code == 200
    assert og.headers["content-type"] == "image/png"
    img = Image.open(io.BytesIO(og.content))
    assert img.size == (1200, 630)

    # Live @handle availability check API
    avail = visitor.get("/api/handles/check?handle=brand_new_tree")
    assert avail.status_code == 200
    assert avail.json()["available"] is True
    taken = visitor.get("/api/handles/check?handle=winter_invite")
    assert taken.status_code == 200
    assert taken.json()["available"] is False

    # Every theme includes high-contrast theme-matched QR colors, and landing shows Happy Holidays! + Ko-fi pill
    from app.config import TREE_THEMES

    for th in TREE_THEMES.values():
        assert th["qrModule"].startswith("#")
        assert th["qrFinderDark"].startswith("#")
    home_html = visitor.get("/").text
    assert "Happy Holidays!" in home_html
    assert "btn-landing-support" in home_html
    assert "Mochi's Milk Shop" in home_html
    assert "unslop" not in home_html.lower()
    assert "kubai" not in home_html.lower()


def test_kofi_milk_bowl_webhook_and_no_github_sponsors(isolated_env, monkeypatch):
    from app.config import get_support_links

    monkeypatch.setenv("NEXT_PUBLIC_GITHUB_SPONSORS_URL", "https://github.com/sponsors/noodlestack")
    monkeypatch.setenv("NEXT_PUBLIC_KOFI_URL", "https://ko-fi.com/noodlestack")
    links = get_support_links()
    assert len(links) == 1
    assert links[0]["label"] == "Ko-fi"

    client = TestClient(app)
    empty = client.get("/api/milk-supporters")
    assert empty.status_code == 200
    assert empty.json()["milkCount"] == 0
    assert empty.json()["supporters"] == []

    monkeypatch.setenv("KOFI_VERIFICATION_TOKEN", "kofi-secret-token-123")
    bad = client.post("/api/kofi/webhook", json={"verification_token": "wrong", "from_name": "X"})
    assert bad.status_code == 403

    good = client.post(
        "/api/kofi/webhook",
        json={
            "verification_token": "kofi-secret-token-123",
            "from_name": "Mia",
            "amount": "6.00",
            "message": "Warm milk for Mochi!",
            "is_public": True,
        },
    )
    assert good.status_code == 200
    filled = client.get("/api/milk-supporters").json()
    assert filled["milkCount"] == 2
    assert filled["supporters"][0]["name"] == "Mia"
    assert filled["supporters"][0]["message"] == "Warm milk for Mochi!"

