# Aircall

`aircallClient({ apiId, apiToken, fetch })` (`0-integrations/aircall`) reads calls and transcripts via Basic auth.

- **`company()`** — Key proof.
- **`calls({ from?, cursor? })`** — Pages calls since a Unix timestamp (oldest first, 50/page). Aircall caps queries at 6 months / 10,000 results, so advance `from` instead of paging deep.
- **`transcript(callId)`** — Returns the call transcript or `null`. Requires Aircall's AI Assist add-on (missing add-on throws `request_failed` 403, `detail: 'ai_assist_required'`).
- **Terms note:** Aircall's API license (§2.1.2) requires express authorization from Aircall and the account owner for third-party Basic auth.
- **Fake (`0-integrations/aircall/fake`):** `fakeAircall({ account: 'api_id:api_token' => ... })`.
