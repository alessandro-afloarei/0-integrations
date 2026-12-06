# Lusha

`lushaClient({ apiKey, fetch })` (`0-integrations/lusha`) reads Lusha's v3 API (v2 retires 2026-11-30).

- **`usage()`** — Key proof returning account credit usage (5 req/min, 0 credits).
- **`person({ email } | { linkedinUrl } | { firstName, lastName, companyDomain })`** / **`company(domain)`** — Returns `{ match, creditsCharged }` without emails/phones/premium reveals (`match` is `null` on `NOT_FOUND` or `COMPLIANCE_RESTRICTED`). Track spend via `creditsCharged`.
- **Errors & retries:** Waits out one `429` (60s). `402` → `request_failed` (out of credits); `403` without v3 access → `request_failed` (`detail: 'v3_not_enabled'`); failed enrichment → `unavailable` (`enrich_failed`).
- **Terms note:** Lusha's legal notice bars third-party platforms from embedding or exposing its API/data without prior written consent.
- **Fake (`0-integrations/lusha/fake`):** `fakeLusha({ account: apiKey => ... })`.
