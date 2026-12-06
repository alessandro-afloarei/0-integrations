# Fathom

`fathomClient({ apiKey, fetch })` (`0-integrations/fathom`) reads a user's meetings and transcripts using their personal API key.

- **`meetings({ createdAfter?, recordedBy?, cursor? })`** — Pages 10 meetings at a time (light call, no transcripts). Filter by `recordedBy` email to isolate a member's own calls from shared ones.
- **`transcript(recordingId)`** — Reads one transcript (heavy call: 30 req/min, may drop to 5). Waits out one `429`.
- **Fake (`0-integrations/fathom/fake`):** `fakeFathom({ meetings: apiKey => ... })`.
