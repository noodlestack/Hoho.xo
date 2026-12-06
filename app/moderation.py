from __future__ import annotations

import re
import unicodedata
from typing import Any

URL_RE = re.compile(r"(https?://|www\.)\S+", re.IGNORECASE)
DANGEROUS_URI_RE = re.compile(r"\b(?:javascript|data|vbscript)\s*:", re.IGNORECASE)
HTML_XSS_RE = re.compile(r"<\s*(?:script|iframe|svg|object|embed)\b|on\w+\s*=", re.IGNORECASE)
BIDI_CONTROL_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2066-\u2069]")
EMAIL_RE = re.compile(r"\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b", re.IGNORECASE)
PHONE_RE = re.compile(r"(?:\+?\d[\d\s\-()]{8,}\d)")
THREAT_RE = re.compile(
    r"\b(?:kill\s+you|i\s+will\s+murder|bomb\s+your|doxx?\s+you|swat\s+you)\b",
    re.IGNORECASE,
)
SELF_HARM_RE = re.compile(
    r"\b(?:kill\s+myself|end\s+my\s+life|hurt\s+myself|want\s+to\s+die|suicid(?:e|al))\b",
    re.IGNORECASE,
)


def sanitize_text_input(text: str, max_len: int = 500) -> dict[str, Any]:
    """Strip BiDi overrides, control chars, and Zalgo combining-mark floods; reject XSS/URI payloads."""
    raw = str(text or "")
    if DANGEROUS_URI_RE.search(raw):
        return {"ok": False, "reason": "Dangerous URI schemes are not allowed.", "sanitized": ""}
    if HTML_XSS_RE.search(raw):
        return {"ok": False, "reason": "HTML tags and script attributes are not allowed.", "sanitized": ""}

    cleaned = BIDI_CONTROL_RE.sub("", raw)
    # Collapse Zalgo combining diacritic floods (> 2 consecutive non-spacing marks)
    out_chars: list[str] = []
    combining_run = 0
    for ch in cleaned:
        if unicodedata.category(ch) == "Mn":
            combining_run += 1
            if combining_run <= 2:
                out_chars.append(ch)
        else:
            combining_run = 0
            out_chars.append(ch)

    normalized = "".join(out_chars).strip()
    if len(normalized) > max_len:
        return {"ok": False, "reason": f"Keep your note under {max_len} characters.", "sanitized": normalized[:max_len]}
    return {"ok": True, "sanitized": normalized}


def classify_message(body: str, muted_words_csv: str = "") -> dict[str, Any]:
    """Local privacy-preserving moderation with XSS/BiDi sanitization and self-harm notice."""
    san = sanitize_text_input(body, max_len=500)
    if not san["ok"]:
        return {"decision": "reject", "reason": san["reason"], "sanitized": ""}
    cleaned = san["sanitized"]
    if len(cleaned) < 1:
        return {"decision": "reject", "reason": "Write a short holiday note first.", "sanitized": ""}
    if URL_RE.search(cleaned):
        return {"decision": "reject", "reason": "Links are not allowed in anonymous notes.", "sanitized": ""}
    if EMAIL_RE.search(cleaned) or PHONE_RE.search(cleaned):
        return {
            "decision": "reject",
            "reason": "Please don't share phone numbers or email addresses.",
            "sanitized": "",
        }
    if THREAT_RE.search(cleaned):
        return {"decision": "reject", "reason": "Please keep holiday notes kind and safe.", "sanitized": ""}

    lowered = cleaned.lower()
    if muted_words_csv:
        for raw_word in muted_words_csv.split(","):
            w = raw_word.strip().lower()
            if len(w) >= 2 and re.search(rf"\b{re.escape(w)}\b", lowered):
                return {
                    "decision": "reject",
                    "reason": "This note contains a word muted by the tree owner.",
                    "sanitized": "",
                }

    self_harm = bool(SELF_HARM_RE.search(cleaned))
    return {"decision": "allow", "selfHarmNotice": self_harm, "sanitized": cleaned}
