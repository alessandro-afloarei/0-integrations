# Breakcold

`breakcoldClient({ apiKey, fetch, userAgent, beforeRequest? })` (`0-integrations/breakcold`) reads Breakcold workspaces, records, notes, meetings, and activity using Breakcold's own field names.

- **Paging:** Lists return `{ items, skipped, cursor }`; walk pages with [`paginate`](paginate.md).
- **Errors & metering:** `beforeRequest(url)` runs before each call; provider error codes (such as `usage_limit`) appear in `ProviderHttpError.detail`.
- **Webhooks:** Verify raw bytes with `verifyWebhook`, then read `deliveryId(breakcold.webhook, request)` (`eventId`) to deduplicate ([`webhooks`](webhooks.md)).
- **Fake (`0-integrations/breakcold/fake`):** `fakeBreakcold` serves caller-supplied fixtures, plus optional `readable: { notes?, meetings? }` for direct-lookup items excluded from ingestion lists.

## Record activity

| Reader | What it returns | Scope |
|---|---|---|
| [`recordTasks(recordId, cursor?)`](https://docs.breakcold.com/api-reference/tasks/list-record-tasks) | Open and completed tasks with due dates, status and linked resources. | `tasks:read` |
| [`recordEvents(recordId, cursor?)`](https://docs.breakcold.com/api-reference/records/list-record-events) | The record timeline, newest first. `occurredAt` is the event time. Changes contain display values. | `records:read`, plus `inbox:read` for conversation events |
| [`conversations(recordId, cursor?)`](https://docs.breakcold.com/api-reference/inbox/list-record-conversations) | Conversation IDs, connected accounts, channels, last message times and available participant metadata. | `inbox:read` |
| [`messages(conversationId, cursor?)`](https://docs.breakcold.com/api-reference/inbox/list-conversation-messages) | Message IDs, direction, send and receipt times, and plaintext when available. | `inbox:read` |
| [`meetings({ workspaceId, cursor? })`](https://docs.breakcold.com/api-reference/meetings/list-meetings) | Active meetings with transcripts. Scheduled `startTimeMs` and `endTimeMs` are separate from actual `startedAtMs` and `endedAtMs`. | `meetings:read` |

Listing conversations omits snippets and makes no message requests. Breakcold returns up to five linked records and can flag a partial participant list with `attendeesTruncated`. Call `messages` separately for the conversations you may read. The reader leaves out HTML and attachments. A message can omit its channel or plaintext.

Times are Unix milliseconds. Check `skipped` on every page for malformed rows, including plaintext over 45,000 characters. The fake accepts optional `tasks`, `events` and `messages` arrays and a `conversations(recordId)` callback.
