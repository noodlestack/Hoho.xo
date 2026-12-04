from __future__ import annotations

import re
from typing import Any

URL_RE = re.compile(r"(https?://|www\.)\S+", re.IGNORECASE)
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


def classify_message(body: str, muted_words_csv: str = "") -> dict[str, Any]:
    """Local privacy-preserving moderation with compassionate self-harm notice (never blocks crisis reach-outs)."""
    cleaned = body.strip()
    if len(cleaned) < 1:
        return {"decision": "reject", "reason": "Write a short holiday note first."}
    if len(cleaned) > 500:
        return {"decision": "reject", "reason": "Keep your note under 500 characters."}
    if URL_RE.search(cleaned):
        return {"decision": "reject", "reason": "Links are not allowed in anonymous notes."}
    if EMAIL_RE.search(cleaned) or PHONE_RE.search(cleaned):
        return {
            "decision": "reject",
            "reason": "Please don't share phone numbers or email addresses.",
        }
    if THREAT_RE.search(cleaned):
        return {"decision": "reject", "reason": "Please keep holiday notes kind and safe."}

    lowered = cleaned.lower()
    if muted_words_csv:
        for raw_word in muted_words_csv.split(","):
            w = raw_word.strip().lower()
            if len(w) >= 2 and re.search(rf"\b{re.escape(w)}\b", lowered):
                return {
                    "decision": "reject",
                    "reason": "This note contains a word muted by the tree owner.",
                }

    self_harm = bool(SELF_HARM_RE.search(cleaned))
    return {"decision": "allow", "selfHarmNotice": self_harm}
