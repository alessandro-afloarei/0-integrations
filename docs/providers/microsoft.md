# Microsoft

Generated from [`src/catalogue/microsoft.ts`](../../src/catalogue/microsoft.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://learn.microsoft.com/en-us/graph/auth-v2-user>
- Id: `microsoft`, imported from `0-integrations/catalogue/microsoft`
- Categories: mail, calendar
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- [Typed module `0-integrations/microsoft`](../modules/microsoft.md)
- Base URL: `https://graph.microsoft.com/v1.0`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.microsoft` holds the app's OAuth client and the `values` it pins.

## Sign-in

### OAuth 2

The person consents at `https://login.microsoftonline.com/common/oauth2/v2.0/authorize`; the code is exchanged at `https://login.microsoftonline.com/common/oauth2/v2.0/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/microsoft`.
- Scopes asked: `offline_access`, `User.Read`, `Mail.Read`, `Calendars.Read`.
- Refresh: a grant with a refresh token is refreshed at `https://login.microsoftonline.com/common/oauth2/v2.0/token`.
- Revoke: none declared.

## Operations

See the [typed module](../modules/microsoft.md) for its methods.

Use [the client](../modules/client.md) for raw requests with `api.json(path)`.
