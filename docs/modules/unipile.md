# Unipile

`unipileClient({ apiKey, fetch })` (`0-integrations/unipile`) connects Unipile V2 (`https://api.unipile.com/v2`) for hosted sign-in, accounts, Gmail/Outlook mail, and calendars. Also exports `unipileMailbox(client, accountId)` implementing [`MailboxReader`](mailbox.md).

## Hosted sign-in & accounts

- **`authLink(link)`** — Creates a hosted sign-in URL (`providers`: `linkedin`, `google`, `outlook`, or `accountId` for reconnect; single-use `state`, `redirectUri`, `expiresOn`, optional `scopes`). Unipile redirects back to `redirectUri` with `account_id`, `provider`, and `state` on success, or `error_type` on failure. `authLink` rejects blank `state` (and invalid `expiresOn`); your app must validate and consume `state`, bind the callback to the initiating browser, check account ownership and accepted creation age, and handle persistence.
- **`account(accountId, signal?)`** — Returns `{ createdAt, provider, email, scopes }` (looks up primary sender via `/email-senders` for mailboxes; `email` is `null` for LinkedIn and other non-mailbox accounts).
- **`deleteAccount(accountId)`** — Removes the account (stopping billing) and revokes the provider grant. Resolves if already deleted.
- Error `detail` uses dotted `thrower.type` (for example `provider.invalid_authorization` vs `api.expired_authorization`).

## Mail & calendars

- **`emails(accountId, { after?, cursor?, limit?, metaOnly? })`** — Pages mail newest-first (up to 100/page, `after` exclusive). `metaOnly: true` omits bodies. Keeps 5 sanitized headers (`list-unsubscribe` blanked, `list-id`, `auto-submitted`, `precedence`, `references`) and drops `bcc`, `reply-to`, `Received`, and attachments.
- **`thread(accountId, threadId)`** — Returns all messages in a thread in one call.
- **`calendars(accountId)`** — Fetches every calendar for the account and returns a `MailboxCalendar[]` array.
- **`events(accountId, calendarId, { start?, end?, updatedAfter?, cursor?, limit? })`** — Returns one page of expanded calendar events and an opaque cursor (unifying provider cursor/offset pagination). Unlike overlap queries on Google/Microsoft, Unipile filters strictly by `start` (events starting after `start`) and `end` (events ending before `end`).
- Dates must be ISO 8601 with an offset (`TypeError('date_invalid')` otherwise).

## Fake (`0-integrations/unipile/fake`)

`fakeUnipile({ accounts, company, posts, authLink?, hostedConsent?, apiKey?, mailboxes? })` simulates hosted consent redirects (bound to registered `redirectUris` and `state`), account lookups/deletions, and cursor-paged mailboxes/calendars. Record `unipile.mail` and `unipile.calendar` with `RECORD_KEY` and `RECORD_ACCOUNT` ([`testing`](testing.md#the-provider-kit)).
