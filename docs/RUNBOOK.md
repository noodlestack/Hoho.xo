# Hoho.xo Operations Runbook

## Health & Verification
- Runtime check: `GET /api/health` (`durable: true` required in production when KV is configured).
- Local QA:
  ```bash
  uv run ruff check app tests
  uv run pytest -v
  node --check public/js/tree-renderer.js public/js/share-export.js public/js/audio-engine.js
  ```

## Moderation & Abuse Handling
- Visitors or owners can report abusive ornaments via `POST /api/trees/{handle}/messages/{msg_id}/report`, immediately hiding the ornament from public views.
- Owners can soft-delete (`DELETE ...?soft=true`), restore (`POST .../restore`), or permanently delete (`DELETE /api/trees/{handle}`).
