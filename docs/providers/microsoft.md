# Microsoft

Generated from [`src/catalogue/microsoft.ts`](../../src/catalogue/microsoft.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://learn.microsoft.com/en-us/graph/auth-v2-user>
- Id: `microsoft`, imported from `0-integrations/catalogue/microsoft`
- Categories: mail, calendar
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://graph.microsoft.com/v1.0`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.microsoft` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### OAuth 2

The person consents at `https://login.microsoftonline.com/common/oauth2/v2.0/authorize`; the code is exchanged at `https://login.microsoftonline.com/common/oauth2/v2.0/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/microsoft`.
- Scopes asked: `offline_access`, `User.Read`, `Mail.Read`, `Calendars.Read`.
- Refresh: a grant with a refresh token is refreshed at `https://login.microsoftonline.com/common/oauth2/v2.0/token`.
- Revoke: none declared.

## Operations

None declared: `api.json(path)` calls the provider.
