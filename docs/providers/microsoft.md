# Microsoft

Generated from [`src/catalogue/microsoft.ts`](../../src/catalogue/microsoft.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://learn.microsoft.com/en-us/graph/auth-v2-user>
- Import: `import { microsoft } from '0-integrations/catalogue/microsoft'`
- Categories: mail, calendar
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Typed module: [`0-integrations/microsoft`](../modules/microsoft.md)
- Base URL: `https://graph.microsoft.com/v1.0`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.microsoft` holds OAuth client + pinned `values`.

## Sign-in

### OAuth 2

The user consents at `https://login.microsoftonline.com/common/oauth2/v2.0/authorize`; the code is exchanged at `https://login.microsoftonline.com/common/oauth2/v2.0/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/microsoft`.
- Scopes: `offline_access`, `User.Read`, `Mail.Read`, `Calendars.Read`.
- Refresh: `https://login.microsoftonline.com/common/oauth2/v2.0/token`.
- Revoke: none declared.

## Operations

See the [typed module](../modules/microsoft.md) for its methods.

Use [the client](../modules/client.md) for raw requests via `api.json(path)`.
