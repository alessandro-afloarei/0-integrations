# Google

Generated from [`src/catalogue/google.ts`](../../src/catalogue/google.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.google.com/identity/protocols/oauth2/web-server>
- Id: `google`, imported from `0-integrations/catalogue/google`
- Categories: mail, calendar
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- [Typed module `0-integrations/google`](../modules/google.md)
- Base URL: `https://gmail.googleapis.com/gmail/v1`
- The `calendar` base: `https://www.googleapis.com/calendar/v3`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.google` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.

## Sign-in

### OAuth 2

The person consents at `https://accounts.google.com/o/oauth2/v2/auth`; the code is exchanged at `https://oauth2.googleapis.com/token`; the access token is sent on every call as a Bearer token in `authorization`.

Before consenting, the person reads: “Google's consent screen lets you untick a permission: keep both Gmail and Calendar ticked, or the connection is refused.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/google`.
- Scopes asked: `https://www.googleapis.com/auth/gmail.readonly`, `https://www.googleapis.com/auth/calendar.readonly`; each must be granted.
- Refresh: a grant with a refresh token is refreshed at `https://oauth2.googleapis.com/token`.
- Revoke: none declared.

## Operations

See the [typed module](../modules/google.md) for its methods.

Use [the client](../modules/client.md) for raw requests with `api.json(path)`.

## Webhook

The `x-goog-channel-token` header is the secret itself.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/google`.
