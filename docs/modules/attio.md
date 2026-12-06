# Attio

`attioClient({ apiKey, fetch })` (`0-integrations/attio`) reads Attio workspaces, records, notes, and members.

- **`workspace()`** — Key proof (`200 { active: false }` and `400` map to `rejected`).
- **`records({ object, createdAfter?, cursor? })`** — Pages records oldest-first (500/page) keyed by attribute slug. Attio does not track update timestamps, so detect edits by re-reading and comparing.
- **`notes(cursor?)`** (50/page) and **`members()`**.
- **Fake (`0-integrations/attio/fake`):** `fakeAttio({ workspace: token => ... })`.
