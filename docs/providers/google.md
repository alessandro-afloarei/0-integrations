# Google

Generated from [`src/catalogue/google.ts`](../../src/catalogue/google.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.google.com/identity/protocols/oauth2/web-server>
- Import: `import { google } from '0-integrations/catalogue/google'`
- Categories: mail, calendar
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Typed module: [`0-integrations/google`](../modules/google.md)
- Base URL: `https://gmail.googleapis.com/gmail/v1`
- Base `calendar`: `https://www.googleapis.com/calendar/v3`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.google` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.

## Sign-in

### OAuth 2

The user consents at `https://accounts.google.com/o/oauth2/v2/auth`; the code is exchanged at `https://oauth2.googleapis.com/token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “Google's consent screen lets you untick a permission: keep both Gmail and Calendar ticked, or the connection is refused.”

- Redirect URI: `<baseUrl>/callback/google`.
- Scopes: `https://www.googleapis.com/auth/gmail.readonly`, `https://www.googleapis.com/auth/calendar.readonly` (all required).
- Refresh: `https://oauth2.googleapis.com/token`.
- Revoke: none declared.

## Operations

See the [typed module](../modules/google.md) for its methods.

Use [the client](../modules/client.md) for raw requests via `api.json(path)`.

## Webhook

Header `x-goog-channel-token` matches the shared secret.

Webhook endpoint: `<baseUrl>/webhooks/google`.
