# Google

`googleMailbox({ token, fetch })` (`0-integrations/google`) implements [`MailboxReader`](mailbox.md) over Gmail and Google Calendar.

- **Scopes:** `google.scopes.default` requests `gmail.readonly` and `calendar.readonly` (Gmail is a restricted scope requiring Google app verification). Enforces `requireGranted` scopes.
- **Connect & revoke:** Account ID is the lowercased Gmail address. No revoke is declared because Google's endpoint revokes all scopes for the entire project; call `https://oauth2.googleapis.com/revoke` yourself if needed. Apps in "Testing" expire refresh tokens after 7 days.
- **Mail:** Lists non-draft messages (excluding spam/trash) with `after:`, fetches metadata 5 at a time, and reads full thread bodies (including >4 KB attachment-backed text parts, never file attachments).
- **Rate limits:** `403 rateLimitExceeded` / `userRateLimitExceeded` → `rate_limited` (retries once after 1s); `403 quotaExceeded` → `rate_limited` (no retry).
- **Webhooks:** `verifyWebhook(google.webhook, request, channelToken)` checks `x-goog-channel-token` for Calendar push notifications.
- **Fake (`0-integrations/google/fake`):** `fakeGoogle` simulates PKCE OAuth (`signIn(state)`), `tokens`, and synthetic `mailboxes(address)` (Gmail metadata headers, >4 KB attachment-backed bodies, Calendar `singleEvents`).
