# Breakcold

`breakcoldClient({ apiKey, fetch, beforeRequest? })` (`0-integrations/breakcold`) reads Breakcold workspaces, records, notes, and meetings using Breakcold's own field names.

- **Paging:** Lists return `{ items, skipped, cursor }`; walk pages with [`paginate`](paginate.md).
- **Errors & metering:** `beforeRequest(url)` runs before each call; provider error codes (such as `usage_limit`) appear in `ProviderHttpError.detail`.
- **Webhooks:** Verify raw bytes with `verifyWebhook`, then read `deliveryId(breakcold.webhook, request)` (`eventId`) to deduplicate ([`webhooks`](webhooks.md)).
- **Fake (`0-integrations/breakcold/fake`):** `fakeBreakcold` serves caller-supplied fixtures, plus optional `readable: { notes?, meetings? }` for direct-lookup items excluded from ingestion lists.
