# HubSpot

Generated from [`src/catalogue/hubspot.ts`](../../src/catalogue/hubspot.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.hubspot.com/docs/api-reference/legacy/authentication/oauth-tokens/v1/migration-guide>
- Import: `import { hubspot } from '0-integrations/catalogue/hubspot'`
- Categories: crm
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Typed module: [`0-integrations/hubspot`](../modules/hubspot.md)
- Base URL: `https://api.hubapi.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.hubspot` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.

## Sign-in

### OAuth 2

The user consents at `https://app.hubspot.com/oauth/authorize`; the code is exchanged at `https://api.hubapi.com/oauth/2026-03/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/hubspot`.
- Scopes: `oauth`, `crm.objects.companies.read`, `crm.objects.contacts.read`, `crm.objects.deals.read`, `crm.objects.owners.read`.
- Optional scope sets (`withScopes`): `tickets` (`crm.objects.tickets.read`); `write` (`crm.objects.contacts.write`, `crm.objects.companies.write`, `crm.objects.deals.write`).
- Scope sets an account may lack (`withScopes`, asked for as `optional_scope`): `custom` (`crm.objects.custom.read`).
- Refresh: `https://api.hubapi.com/oauth/2026-03/token`.
- Revoke: RFC 7009 at `https://api.hubapi.com/oauth/2026-03/token/revoke`, sending refresh token.

### Key

Use `signInWith(hubspot, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accessToken` | Access token | the user, secret | For your own HubSpot account: the static auth access token of an app installed in it, holding the oauth scope that sign-in needs; an app for other accounts connects with the OAuth 2 sign-in, as HubSpot requires. |

## Operations

See the [typed module](../modules/hubspot.md) for its methods.

Use [the client](../modules/client.md) for raw requests via `api.json(path)`.

## Webhook

HMAC-SHA256 of `{method}{url}{body}{timestamp}` (base64) in `x-hubspot-signature-v3`.
Timestamp in `x-hubspot-request-timestamp` (checked for age).

Webhook endpoint: `<baseUrl>/webhooks/hubspot`.
