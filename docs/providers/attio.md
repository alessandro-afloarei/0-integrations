# Attio

Generated from [`src/catalogue/attio.ts`](../../src/catalogue/attio.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.attio.com/rest-api/guides/authentication>
- Import: `import { attio } from '0-integrations/catalogue/attio'`
- Categories: crm
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Typed module: [`0-integrations/attio`](../modules/attio.md)
- Base URL: `https://api.attio.com/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.attio` holds OAuth client + pinned `values`.

## Sign-in

### OAuth 2

The user consents at `https://app.attio.com/authorize`; the code is exchanged at `https://app.attio.com/oauth/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/attio`.
- Scopes: none.
- Refresh: `https://app.attio.com/oauth/token`.
- Revoke: RFC 7009 at `https://app.attio.com/oauth/revoke`, sending access token.

### Key

Use `signInWith(attio, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by |
|---|---|---|
| `apiKey` | API key | the user, secret |

## Operations

See the [typed module](../modules/attio.md) for its methods.

Use [the client](../modules/client.md) for raw requests via `api.json(path)`.
