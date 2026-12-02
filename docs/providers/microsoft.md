# Microsoft

Generated from [`src/catalogue/microsoft.ts`](../../src/catalogue/microsoft.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `microsoft`, imported from `0-integrations/catalogue/microsoft`
- Categories: mail, calendar
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://learn.microsoft.com/en-us/graph/auth-v2-user
- Base URL: `https://graph.microsoft.com/v1.0`

## Sign-in

### OAuth 2

The person consents at `https://login.microsoftonline.com/common/oauth2/v2.0/authorize`; the code is exchanged at `https://login.microsoftonline.com/common/oauth2/v2.0/token`.

- Scopes asked: `offline_access`, `User.Read`, `Mail.Read`, `Calendars.Read`.
- Refresh: a grant with a refresh token is refreshed at `https://login.microsoftonline.com/common/oauth2/v2.0/token`.
- Revoke: none declared.

```ts
import { microsoft } from '0-integrations/catalogue/microsoft';

// In integrations({ ... }):
entries: [microsoft],
oauth: { microsoft: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/microsoft; the person starts with a form posted to https://app.example.com/api/integrations/connect/microsoft.
const api = await app.open(microsoft, connectionId, owner);
// No operation declared: api?.json(path) calls the provider.
```

## Operations

None declared: `api.json(path)` calls the provider.
