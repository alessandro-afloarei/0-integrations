# `mailbox`

`0-integrations/mailbox` defines a shared read-only `MailboxReader` interface and normalized types (`MailboxEmail`, `MailboxCalendar`, `MailboxEvent`) implemented by [Google](google.md), [Microsoft](microsoft.md), and [Unipile](unipile.md).

## `MailboxReader` methods

| Method | Behavior |
|---|---|
| `identify()` | Resolves to `{ email }` (lowercased mailbox address; proves the grant). |
| `messages({ after?, cursor?, limit? })` | Pages messages after a time (newest first, headers/metadata without bodies, excludes drafts). |
| `thread(threadId, { cursor?, limit? })` | Returns thread messages with bodies and 5 kept headers (`list-unsubscribe` blanked, `list-id`, `auto-submitted`, `precedence`, `references`), excluding drafts. |
| `primaryCalendar()` | Resolves to the user's primary `MailboxCalendar`, or `null` if none exists. |
| `events(calendarId, { start, end, cursor?, limit? })` | Pages expanded event instances for the `[start, end]` window with `visibility` (`private` vs `public`). Window boundary semantics follow each provider (overlap on Google/Microsoft; see [Unipile](unipile.md) for Unipile's `start`/`end` filters). |

## Notes

- All `Unipile*` type names are aliases of the `Mailbox*` types.
- `bcc`, `reply-to`, `Received` headers, and attachments are dropped.
- Dates require ISO 8601 timestamps with an offset (`TypeError('date_invalid')` otherwise).
- See [Google](google.md), [Microsoft](microsoft.md), and [Unipile](unipile.md) for provider-specific behaviors and fakes.
