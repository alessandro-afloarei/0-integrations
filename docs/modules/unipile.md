# Unipile

`unipileClient({ apiKey, fetch })` (`0-integrations/unipile`) connects Unipile V2 (`https://api.unipile.com/v2`) for hosted sign-in, accounts, chats, LinkedIn activity, mail, and calendars. Also exports `unipileMailbox(client, accountId)` implementing [`MailboxReader`](mailbox.md).

## Hosted sign-in & accounts

- **`authLink(link)`** — Creates a hosted sign-in URL for `linkedin`, `whatsapp`, `google`, or `outlook` (or `accountId` to reconnect) with single-use `state`, `redirectUri`, `expiresOn`, and optional `scopes`. Validate and consume `state`, bind the callback to the initiating browser, and check account ownership before linking.
- **`account(accountId, signal?)`** — Returns `{ createdAt, provider, userId?, email, scopes, activeVerified? }`. `activeVerified` is `true` only when the returned ID matches, `status === 'running'`, and `is_locked === false`. Mailboxes look up primary sender via `/email-senders`; other accounts return `email: null`.
- **`deleteAccount(accountId)`** — Removes the account (stopping billing) and revokes the provider grant; resolves if already deleted.
- **`readUnipileAccountEvent(request, secret)`** — Verifies `unipile-signature` over raw bytes (from [`readCappedBody`](webhooks.md)) within 5 minutes and parses `account.add` / `account.reconnect` events (`{ verified: false }`, `{ verified: true, event: null }`, or `{ verified: true, event }`). Deduplicate by `event.id`, match event `type`, `provider`, and `state` to the pending sign-in (and check expected `accountId` on reconnect), fetch `account(event.accountId)` requiring `activeVerified === true` plus matching `provider` and `userId`, and consume `state` once.
- Error `detail` uses dotted `thrower.type` (for example `provider.invalid_authorization`).

## Conversations & LinkedIn activity

All lists return `Page<T>` (`{ items, skipped, cursor }`; limit default 20, max 100). Repeat original filters alongside `cursor` for offset pagination.

- **`chats(accountId, query)`** / **`chat(accountId, chatId)`** — Metadata only (drops embedded last message). Request `type: '1to1'` and verify returned type before reading messages.
- **`participants(accountId, chatId, query)`** — Group members with `is_self` (rejected on direct chats).
- **`messages(accountId, chatId, query)`** — Text, direction, sender, timestamp, visibility/disappearing flags, and `is_forwarded` (drops quoted/forwarded bodies and attachments).
- **`profile(accountId, userId)`** — Requests `with_sections=linkedin_experience` only (no profile visit reported). `specifics.experience` is `null` if unavailable, `[]` if empty.
- **`ownPosts(accountId, query)`** / **`postComments`** / **`postReactions`** — Reads own posts (including reposts), comments, and reactions (`is_sender`; reactions have `created_at: null`).

## Mail & calendars

- **`emails(accountId, { after?, cursor?, limit?, metaOnly? })`** / **`thread(accountId, threadId)`** — Newest-first (up to 100/page). Keeps 5 sanitized headers (`list-unsubscribe` blanked, `list-id`, `auto-submitted`, `precedence`, `references`) and drops `bcc`, `reply-to`, `Received`, and attachments. Sets `direct_participants_verified: true` only for one valid sender, one valid To address, and explicitly empty CC/BCC arrays.
- **`calendars(accountId)`** / **`events(accountId, calendarId, { start?, end?, updatedAfter?, cursor?, limit? })`** — Expanded events with unified opaque cursors. Unlike overlap queries on Google/Microsoft, Unipile filters strictly by `start` (after) and `end` (before). Dates require ISO 8601 with an offset (`TypeError('date_invalid')`).

## Fake (`0-integrations/unipile/fake`)

`fakeUnipile({ accounts, company, posts, authLink?, hostedConsent?, apiKey?, mailboxes?, activity? })` simulates hosted consent redirects, account lookups/deletions, mailboxes/calendars, and activity (`chats`, `profiles`, `ownPosts`). Opt into verified fixtures with `activeVerified: true` on accounts and `direct_participants_verified: true` on emails.
