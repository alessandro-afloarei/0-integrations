# Figma

Generated from [`src/catalogue/figma.ts`](../../src/catalogue/figma.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.figma.com/docs/rest-api/oauth-apps/>
- Import: `import { figma } from '0-integrations/catalogue/figma'`
- Categories: design
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.figma.com/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.figma` holds OAuth client + pinned `values`.

## Sign-in

### OAuth 2

The user consents at `https://www.figma.com/oauth`; the code is exchanged at `https://api.figma.com/v1/oauth/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/figma`.
- Scopes: `current_user:read`.
- Refresh: `https://api.figma.com/v1/oauth/refresh`.
- Revoke: none declared.

### Key

Use `signInWith(figma, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call in the `x-figma-token` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accessToken` | Personal access token | the user, secret | For your own Figma account: generate it under Settings, then Security, with the current\_user:read scope. |

## Operations

Use [the client](../modules/client.md) for raw requests via `api.json(path)`.
