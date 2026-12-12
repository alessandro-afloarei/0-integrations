# HubSpot

Generated from [`src/catalogue/hubspot.ts`](../../src/catalogue/hubspot.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.hubspot.com/docs/api-reference/legacy/authentication/oauth-tokens/v1/migration-guide>
- Id: `hubspot`, imported from `0-integrations/catalogue/hubspot`
- Categories: crm
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- [Typed module `0-integrations/hubspot`](../modules/hubspot.md)
- Base URL: `https://api.hubapi.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.hubspot` holds the app's OAuth client and the `values` it pins.

## Sign-in

### OAuth 2

The person consents at `https://app.hubspot.com/oauth/authorize`; the code is exchanged at `https://api.hubapi.com/oauth/2026-03/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/hubspot`.
- Scopes asked: `oauth`, `crm.objects.companies.read`, `crm.objects.contacts.read`, `crm.objects.deals.read`, `crm.objects.owners.read`.
- Optional scope sets (`withScopes`): `tickets` (`crm.objects.tickets.read`).
- Refresh: a grant with a refresh token is refreshed at `https://api.hubapi.com/oauth/2026-03/token`.
- Revoke: RFC 7009 at `https://api.hubapi.com/oauth/2026-03/token/revoke`, sending the refresh token.

### Key

Offered in place of the first sign-in by `signInWith(hubspot, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Access token | the person, secret |  |  | For your own HubSpot account: the static auth access token of an app installed in it, holding the oauth scope that sign-in needs; an app for other accounts connects with the OAuth 2 sign-in, as HubSpot requires. |

## Operations

See the [typed module](../modules/hubspot.md) for its methods.

Use [the client](../modules/client.md) for raw requests with `api.json(path)`.
