# Fireflies

`firefliesClient({ apiKey, fetch, signal? })` (`0-integrations/fireflies`) reads users, transcripts, paged lists, and keyword search.

## Methods

- **`user()`** — Key proof returning the API key owner.
- **`transcript(id)`** — Reads one transcript (`null` if missing; throws `FirefliesTranscriptError` from `0-integrations/fireflies/errors` with sanitized `path` if malformed).
- **`search(...)`** — Keyword search (`limit` 1–50; invalid values throw `limit_invalid`).
- **`transcripts(...)` / `changedTranscripts(client, { userId, fromDate, toDate, cursor? })`** — Pages 50-record chunks via [`paginate`](paginate.md). Filters by **creation date** (not modification date) with no ordering guarantee, so use overlapping windows (for example 3 days) and deduplicate in your app. Cursors bind to `(userId, fromDate, toDate)`; mismatched cursors throw `cursor_invalid`.

## Webhooks

Verify raw bytes with [`verifyWebhook`](webhooks.md), then call `parseWebhook(body)` to extract V2 `event`, `meeting_id`, and timestamp (`null` if malformed). Fireflies declares no `deliveryId` because resends reuse `(event, meeting_id)`; deduplicate on `(event, meeting_id, reprocessed_at)`.

## Fake (`0-integrations/fireflies/fake`)

`fakeFireflies({ account: apiKey => ({ user, transcripts }) })` (return `null` to reject a key). Pass routes to `fakeFetch` or `respondFrom`.
