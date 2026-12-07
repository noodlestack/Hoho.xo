from __future__ import annotations

from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.moderation import classify_message, sanitize_text_input
from app.og_and_qr import generate_qr_matrix, sign_share_token, verify_share_token
from app.security import reset_rate_limits_for_tests
from app.store import update_message


@pytest.fixture(autouse=True)
def isolated_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    store_file = tmp_path / "hoho-hardening-store.json"
    monkeypatch.setenv("HOHO_STORE_FILE", str(store_file))
    monkeypatch.delenv("UPSTASH_REDIS_REST_URL", raising=False)
    monkeypatch.delenv("UPSTASH_REDIS_REST_TOKEN", raising=False)
    monkeypatch.delenv("KV_REST_API_URL", raising=False)
    monkeypatch.delenv("KV_REST_API_TOKEN", raising=False)
    monkeypatch.delenv("VERCEL", raising=False)
    reset_rate_limits_for_tests()
    yield store_file


def test_xss_uri_bidi_and_zalgo_sanitization():
    assert classify_message("<script>alert(1)</script>")["decision"] == "reject"
    assert classify_message("<img src=x onerror=alert(1)>")["decision"] == "reject"
    assert classify_message("javascript:alert(1)")["decision"] == "reject"
    assert classify_message("data:text/html,<svg onload=alert(1)>")["decision"] == "reject"

    bidi = sanitize_text_input("Happy \u202Eevil\u202C Holidays!\x00")
    assert bidi["ok"] is True
    assert "\u202E" not in bidi["sanitized"]
    assert "\x00" not in bidi["sanitized"]

    zalgo = sanitize_text_input("H" + "\u0301" * 12 + "o")
    assert zalgo["ok"] is True
    assert len(zalgo["sanitized"]) == 4


def test_one_time_reveal_expiry_soft_delete_report_and_audit(isolated_env: Path):
    owner = TestClient(app)
    reg = owner.post(
        "/api/trees",
        json={"mode": "register", "handle": "frost_2026", "password": "WinterPassword99"},
    )
    assert reg.status_code == 201

    visitor = TestClient(app)
    # 1. Create a one-time reveal message
    res = visitor.post(
        "/api/trees/frost_2026/messages",
        json={"body": "Secret gift code: SNOW-99", "oneTimeReveal": True, "expiresInHours": 24},
    )
    assert res.status_code == 201
    msg_id = res.json()["ornament"]["id"]

    # 2. Preview / mail endpoint must NOT leak oneTimeReveal body before explicit reveal
    mail = owner.get("/api/trees/frost_2026/mail")
    assert mail.status_code == 200
    assert "SNOW-99" not in mail.text
    assert mail.json()["messages"][0]["oneTimePending"] is True

    # 3. Reveal once -> returns body; second reveal -> 410 Gone
    rev1 = owner.post(f"/api/trees/frost_2026/messages/{msg_id}/reveal")
    assert rev1.status_code == 200
    assert rev1.json()["body"] == "Secret gift code: SNOW-99"
    rev2 = owner.post(f"/api/trees/frost_2026/messages/{msg_id}/reveal")
    assert rev2.status_code == 410

    # 4. Soft delete & restore
    soft_del = owner.delete(f"/api/trees/frost_2026/messages/{msg_id}?soft=true")
    assert soft_del.status_code == 200
    assert soft_del.json()["soft"] is True
    assert len(owner.get("/api/trees/frost_2026/mail").json()["messages"]) == 0

    restored = owner.post(f"/api/trees/frost_2026/messages/{msg_id}/restore")
    assert restored.status_code == 200
    assert len(owner.get("/api/trees/frost_2026/mail").json()["messages"]) == 1

    # 5. Abuse report flags on 1st/2nd report and auto-hides on 3rd report (anti-griefing)
    rep1 = visitor.post(f"/api/trees/frost_2026/messages/{msg_id}/report")
    assert rep1.status_code == 200
    assert rep1.json()["status"] == "flagged"
    rep2 = visitor.post(f"/api/trees/frost_2026/messages/{msg_id}/report")
    assert rep2.status_code == 200
    assert rep2.json()["status"] == "flagged"
    rep3 = visitor.post(f"/api/trees/frost_2026/messages/{msg_id}/report")
    assert rep3.status_code == 200
    assert rep3.json()["status"] == "hidden"
    assert owner.get("/api/trees/frost_2026").json()["totalVisible"] == 0

    # 6. Privacy-safe audit log records events without leaking raw IPs or letter bodies
    audit = owner.get("/api/trees/frost_2026/audit")
    assert audit.status_code == 200
    events = audit.json()["events"]
    kinds = {e["eventType"] for e in events}
    assert {"created", "revealed", "soft_deleted", "restored", "reported"} <= kinds
    assert "SNOW-99" not in audit.text
    assert "127.0.0.1" not in audit.text


@pytest.mark.anyio
async def test_expired_message_is_excluded(isolated_env: Path):
    owner = TestClient(app)
    owner.post(
        "/api/trees",
        json={"mode": "register", "handle": "exp_2026", "password": "WinterPassword99"},
    )
    sent = owner.post(
        "/api/trees/exp_2026/messages",
        json={"body": "Ephemeral holiday wish", "expiresInHours": 1},
    )
    msg_id = sent.json()["ornament"]["id"]
    past = (datetime.now(UTC) - timedelta(hours=2)).isoformat()
    await update_message("exp_2026", msg_id, {"expiresAt": past})
    assert owner.get("/api/trees/exp_2026/mail").json()["messages"] == []


def test_qr_bounds_high_contrast_checksum_and_security_headers():
    mat = generate_qr_matrix("https://hoho-xo.vercel.app/t/mia", high_contrast=True, strict=True)
    assert mat["ok"] is True
    assert mat["ec"] == "H"
    assert mat["border"] == 4
    assert mat["colors"] == {"fg": "#000000", "bg": "#FFFFFF"}

    with pytest.raises(ValueError):
        generate_qr_matrix("x" * 600, strict=True)

    token = sign_share_token("mia", "secret-key")
    assert verify_share_token("mia", token, "secret-key") is True
    assert verify_share_token("mia", "bad-token", "secret-key") is False

    client = TestClient(app)
    bad_qr = client.get("/api/qr", params={"url": "https://hoho-xo.vercel.app/" + "a" * 600})
    assert bad_qr.status_code == 400

    health = client.get("/api/health")
    assert health.headers["referrer-policy"] == "no-referrer"
    assert health.headers["x-frame-options"] == "DENY"
    assert health.headers["x-content-type-options"] == "nosniff"


def test_qa_regressions_oauth_start_qr_origin_and_audit_cleanup(isolated_env: Path):
    client = TestClient(app)

    # 1. GET /api/auth/google/start no longer 404s (redirects cleanly)
    oauth_start = client.get("/api/auth/google/start?callbackURL=/", follow_redirects=False)
    assert oauth_start.status_code == 302

    # 2. /api/qr rejects off-origin URLs
    bad_qr = client.get("/api/qr?url=https://evil.example.com/")
    assert bad_qr.status_code == 400
    good_qr = client.get("/api/qr?url=https://hoho-xo.vercel.app/")
    assert good_qr.status_code == 200
    assert good_qr.json()["ok"] is True

    # 3. Landing includes mochi-dialogues.js & <main>, omits techy Bayer/CRT header buttons
    home = client.get("/")
    assert home.status_code == 200
    assert "/js/mochi-dialogues.js" in home.text
    assert '<main class="stage-shell"' in home.text
    assert "Bayer Dither" not in home.text

    # 4. Deleting a tree wipes its audit log so handle reuse never leaks prior events
    reg = client.post(
        "/api/trees",
        json={"mode": "register", "handle": "clean_2026", "password": "WinterPassword99"},
    )
    assert reg.status_code == 201
    client.post("/api/trees/clean_2026/messages", json={"body": "Happy Holidays!"})
    assert len(client.get("/api/trees/clean_2026/audit").json()["events"]) >= 1
    assert client.delete("/api/trees/clean_2026").status_code == 200

    # Re-registering same handle starts with a clean empty audit log
    reg2 = client.post(
        "/api/trees",
        json={"mode": "register", "handle": "clean_2026", "password": "WinterPassword99"},
    )
    assert reg2.status_code == 201
    assert client.get("/api/trees/clean_2026/audit").json()["events"] == []
