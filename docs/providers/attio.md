# Attio

Generated from [`src/catalogue/attio.ts`](../../src/catalogue/attio.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.attio.com/rest-api/guides/authentication>
- Id: `attio`, imported from `0-integrations/catalogue/attio`
- Categories: crm
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- [Typed module `0-integrations/attio`](../modules/attio.md)
- Base URL: `https://api.attio.com/v2`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.attio` holds the app's OAuth client and the `values` it pins.

## Sign-in

### OAuth 2

The person consents at `https://app.attio.com/authorize`; the code is exchanged at `https://app.attio.com/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/attio`.
- Scopes asked: none.
- Refresh: a grant with a refresh token is refreshed at `https://app.attio.com/oauth/token`.
- Revoke: RFC 7009 at `https://app.attio.com/oauth/revoke`, sending the access token.

### Key

Offered in place of the first sign-in by `signInWith(attio, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  |  |

## Operations

See the [typed module](../modules/attio.md) for its methods.

Use [the client](../modules/client.md) for raw requests with `api.json(path)`.
