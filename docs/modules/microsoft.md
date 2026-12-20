# Microsoft

`graphMailbox({ token, fetch })` (`0-integrations/microsoft`) implements [`MailboxReader`](mailbox.md) over Outlook mail and calendar via Microsoft Graph.

```ts
import { microsoft } from '0-integrations/catalogue/microsoft';
import { graphMailbox } from '0-integrations/microsoft';

const api = await app.open(microsoft, connectionId, owner);
if (!api) throw new Error('Connection unavailable');
const calendar = await graphMailbox(api).primaryCalendar();
```

- **Scopes:** `microsoft.scopes.default` requests `offline_access User.Read Mail.Read Calendars.Read`.
- **Connect & revoke:** Account ID is the lowercased immutable Graph `id` (never `mail`, preventing nOAuth spoofing). Rotates refresh tokens on every refresh and has no per-app revoke endpoint.
- **Mail & folders:** Derives message roles from well-known folders (fetched once per reader); returns HTML bodies; drops non-email Exchange X500 addresses; follows `@odata.nextLink` on Graph only.
- **Calendar:** Requests events in UTC (`Prefer: outlook.timezone="UTC"`), maps all-day events to the nearest UTC midnight (UTC−11 to UTC+12), and merges the user's own response status into attendees.
- **Fake (`0-integrations/microsoft/fake`):** `fakeMicrosoft` simulates PKCE OAuth (`signIn(state)`), `tokens`, and synthetic `mailboxes(address)` (Graph `InefficientFilter`, timezone offsets).
