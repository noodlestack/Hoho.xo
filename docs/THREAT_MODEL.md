# Hoho.xo Threat Model

| Surface | Threat | Mitigation |
| :--- | :--- | :--- |
| Anonymous message body | Stored XSS, `javascript:` URI, BiDi spoofing, Zalgo DoS | `sanitize_text_input` strips BiDi/control chars, caps combining marks, rejects HTML/script/dangerous URIs; strict `default-src 'self'` CSP |
| Sealed / One-Time letters | Premature body leak in public tree or mail list preview | `to_public_tree_data`, `_redact_one_time_previews`, and `_apply_christmas_lock` strip bodies until explicit reveal |
| QR codes | Oversized unreadable payloads or low-contrast scanning failure | 512-byte strict limit + high-contrast ECC-H (`border=4`) option |
| CSRF / Origin spoofing | Cross-origin state mutation | `assert_same_origin` check + `HttpOnly` SameSite owner cookies |
