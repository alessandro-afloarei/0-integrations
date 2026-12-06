# Google

`googleMailbox({ token, fetch })` (`0-integrations/google`) implements [`MailboxReader`](mailbox.md) over Gmail and Google Calendar.

## Notes

- **Scopes:** `google.scopes.default` requests `gmail.readonly` and `calendar.readonly` (Gmail is a restricted scope requiring Google app verification).
- **Mail:** Lists non-draft messages (excluding spam/trash) with `after:`, fetches metadata 5 at a time, and reads full thread bodies (including large attachment-backed text parts, never file attachments).
- **Rate limits:** Maps `403 rateLimitExceeded` / `userRateLimitExceeded` to `rate_limited` (retries once after 1s) and `403 quotaExceeded` to `rate_limited` (no retry).
- **Connect & revoke:** See [connect › Google and Microsoft](connect.md#google-and-microsoft).
- **Webhooks:** `verifyWebhook(google.webhook, request, channelToken)` checks `x-goog-channel-token` for Calendar push notifications.
- **Fake (`0-integrations/google/fake`):** `fakeGoogle` simulates PKCE OAuth and Gmail/Calendar reads (see [Microsoft](microsoft.md) for shared fake options).
