# GitHub

Generated from [`src/catalogue/github.ts`](../../src/catalogue/github.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.github.com/en/rest/authentication/authenticating-to-the-rest-api>
- Import: `import { github } from '0-integrations/catalogue/github'`
- Categories: code
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Typed module: [`0-integrations/github`](../modules/github.md)
- Base URL: `https://api.github.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.github` holds OAuth client + pinned `values`.

## Sign-in

### OAuth 2

The user consents at `https://github.com/login/oauth/authorize`; the code is exchanged at `https://github.com/login/oauth/access_token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/github`.
- Scopes: none.
- Refresh: `https://github.com/login/oauth/access_token`.
- Revoke: client-authenticated `DELETE https://api.github.com/applications/{clientId}/token` with access token (`{clientId}` is the OAuth client id).

### Key

Use `signInWith(github, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by |
|---|---|---|
| `apiKey` | API key | the user, secret |

## Operations

See the [typed module](../modules/github.md) for its methods.

Use [the client](../modules/client.md) for raw requests via `api.json(path)`.
