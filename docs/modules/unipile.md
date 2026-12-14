# Unipile

`unipileClient({ apiKey, fetch })` (`0-integrations/unipile`) connects Unipile V2 (`https://api.unipile.com/v2`) for hosted sign-in, accounts, chats, LinkedIn activity, Gmail/Outlook mail, and calendars. Also exports `unipileMailbox(client, accountId)` implementing [`MailboxReader`](mailbox.md).

## Hosted sign-in & accounts

- **[`authLink(link)`](https://developer.unipile.com/v2.0/reference/createauthlink)** — Creates a hosted sign-in URL. Choose `linkedin`, `whatsapp`, `google` or `outlook` in `providers`, or pass `accountId` to reconnect. Supply a single-use `state`, `redirectUri`, `expiresOn` and optional Google/Outlook `scopes`. Unipile redirects back to `redirectUri` with `account_id`, `provider`, and `state` on success, or `error_type` on failure. `authLink` rejects blank `state` and invalid `expiresOn`. Validate and consume `state`, bind the callback to the initiating browser, check account ownership and accepted creation age, and handle persistence.
- **[`account(accountId, signal?)`](https://developer.unipile.com/v2.0/reference/getaccount)** — Returns `{ createdAt, provider, userId?, email, scopes }`. The hosted `accountId` scopes every read. When available, `userId` identifies the owner on the underlying provider. Mailboxes look up the primary sender via `/email-senders`. Other accounts return `email: null`.
- **`deleteAccount(accountId)`** — Removes the account (stopping billing) and revokes the provider grant. Resolves if already deleted.
- Error `detail` uses dotted `thrower.type` (for example `provider.invalid_authorization` vs `api.expired_authorization`).

Obtain permission before [linking or reconnecting](https://developer.unipile.com/v2.0/docs/authenticate-with-hosted-auth) an account. Keep the API key on the server and restrict reads to authorized accounts and people. A `whatsapp` connection alone cannot establish WhatsApp Business status or a customer relationship.

## Conversations

- [`chats(accountId, { type?, after?, limit?, cursor? })`](https://developer.unipile.com/v2.0/reference/getchatslist) and [`chat(accountId, chatId)`](https://developer.unipile.com/v2.0/reference/getchat) return metadata only, dropping any embedded last message. Ask for `type: '1to1'` and check the returned type and flags before reading messages. Providers may ignore filters. A direct peer can have only a `user_id`, with no `user` object.
- [`participants(accountId, chatId, query)`](https://developer.unipile.com/v2.0/reference/getparticipantslist) lists group members with `is_self`. Unipile rejects this operation on direct chats.
- [`messages(accountId, chatId, { after?, limit?, cursor? })`](https://developer.unipile.com/v2.0/reference/getmessageslist) returns text when available, direction, sender, timestamp, event and visibility flags. `is_forwarded` records the presence of a forwarded message wrapper. Original forwarded bodies, quotes and attachments are omitted. Conversation retention (`disappearing_messages_timer`) is separate from individual message `view_mode`, `is_disappearing` and `expires_at`.

## LinkedIn activity

- [`profile(accountId, userId)`](https://developer.unipile.com/v2.0/reference/getuserprofile) requests only `with_sections=linkedin_experience` and never reports a profile visit. It keeps identity, profile links and company, title and date evidence. `specifics.experience` is `null` when unavailable and `[]` for an explicitly empty section. A missing end date alone cannot verify current employment.
- [`ownPosts(accountId, query)`](https://developer.unipile.com/v2.0/reference/getpostslist) uses `me` and includes reposts. Keep the post ID and `share_url` with its [`postComments(accountId, postId, query)`](https://developer.unipile.com/v2.0/reference/getpostcommentslist) and [`postReactions(accountId, postId, query)`](https://developer.unipile.com/v2.0/reference/getpostreactionslist). Both expose `is_sender`. Reactions have a sender and value, with no provider date or reaction ID, so `created_at` is always `null`.

Conversation and LinkedIn lists return `Page<T>` with `items`, malformed row IDs in `skipped` (`null` if absent) and an opaque `cursor`. Pass `{}` for defaults, or use `{ limit, cursor }` (default 20, up to 100). Repeat the original filters with each page so offset pagination keeps them. For provider cursors the client sends only the cursor and limit. `after` is exclusive, applied to chat creation or message time where supported.

## Mail & calendars

- **`emails(accountId, { after?, cursor?, limit?, metaOnly? })`** — Pages mail newest-first (up to 100/page, `after` exclusive). `metaOnly: true` omits bodies. Keeps 5 sanitized headers (`list-unsubscribe` blanked, `list-id`, `auto-submitted`, `precedence`, `references`) and drops `bcc`, `reply-to`, `Received`, and attachments.
- **`thread(accountId, threadId)`** — Returns all messages in a thread in one call.
- **`calendars(accountId)`** — Fetches every calendar for the account and returns a `MailboxCalendar[]` array.
- **`events(accountId, calendarId, { start?, end?, updatedAfter?, cursor?, limit? })`** — Returns one page of expanded calendar events and an opaque cursor (unifying provider cursor/offset pagination). Unlike overlap queries on Google/Microsoft, Unipile filters strictly by `start` (events starting after `start`) and `end` (events ending before `end`).
- Dates must be ISO 8601 with an offset (`TypeError('date_invalid')` otherwise).

## Fake (`0-integrations/unipile/fake`)

`fakeUnipile({ accounts, company, posts, authLink?, hostedConsent?, apiKey?, mailboxes?, activity? })` simulates hosted consent redirects (bound to registered `redirectUris` and `state`), account lookups/deletions, and cursor-paged mailboxes/calendars. Supply `activity(accountId)` with `chats` (optional `participants` and `messages` per chat), `profiles` and `ownPosts` (optional `comments` and `reactions` per post). Record `unipile.mail` and `unipile.calendar` with `RECORD_KEY` and `RECORD_ACCOUNT` ([`testing`](testing.md#the-provider-kit)).
