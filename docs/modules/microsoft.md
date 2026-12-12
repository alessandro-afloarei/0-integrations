# Microsoft

`graphMailbox({ token, fetch })` (`0-integrations/microsoft`) implements [`MailboxReader`](mailbox.md) over Outlook mail and calendar via Microsoft Graph.

Reuse a saved connection for identity, mail and calendar calls within a request or job.

```ts
import { microsoft } from '0-integrations/catalogue/microsoft';
import { graphMailbox } from '0-integrations/microsoft';

const api = await app.open(microsoft, connectionId, owner);
if (!api) throw new Error('Connection unavailable');
const reader = graphMailbox(api);
const calendar = await reader.primaryCalendar();
```

## Notes

- **Scopes:** `microsoft.scopes.default` requests `offline_access User.Read Mail.Read Calendars.Read`.
- **Mail & folders:** Derives message roles from well-known folders (fetched once per reader); returns HTML bodies; drops non-email Exchange X500 addresses; follows `@odata.nextLink` on Graph only.
- **Calendar:** Requests events in UTC (`Prefer: outlook.timezone="UTC"`), maps all-day events to the nearest UTC midnight (accurate from UTC−11 to UTC+12), and merges the user's own response status into attendees.
- **Connect & revoke:** See [connect › Google and Microsoft](connect.md#google-and-microsoft).

## Fakes (`0-integrations/microsoft/fake`, `0-integrations/google/fake`)

`fakeMicrosoft` and `fakeGoogle` simulate PKCE OAuth (`signIn(state)`), `tokens`, and synthetic `mailboxes(address)` including provider quirks (Graph `InefficientFilter` and timezone offsets, Gmail metadata headers and > 4 KB attachment-backed bodies, Calendar `singleEvents`).
