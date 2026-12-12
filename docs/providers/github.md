# GitHub

Generated from [`src/catalogue/github.ts`](../../src/catalogue/github.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.github.com/en/rest/authentication/authenticating-to-the-rest-api>
- Id: `github`, imported from `0-integrations/catalogue/github`
- Categories: code
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- [Typed module `0-integrations/github`](../modules/github.md)
- Base URL: `https://api.github.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.github` holds the app's OAuth client and the `values` it pins.

## Sign-in

### OAuth 2

The person consents at `https://github.com/login/oauth/authorize`; the code is exchanged at `https://github.com/login/oauth/access_token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/github`.
- Scopes asked: none.
- Refresh: a grant with a refresh token is refreshed at `https://github.com/login/oauth/access_token`.
- Revoke: a request the app's OAuth client signs, `DELETE https://api.github.com/applications/{clientId}/token`, with the access token; `{clientId}` is the app's OAuth client id.

### Key

Offered in place of the first sign-in by `signInWith(github, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  |  |

## Operations

See the [typed module](../modules/github.md) for its methods.

Use [the client](../modules/client.md) for raw requests with `api.json(path)`.
