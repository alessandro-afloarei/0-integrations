# Firecrawl

Generated from [`src/catalogue/firecrawl.ts`](../../src/catalogue/firecrawl.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.firecrawl.dev/api-reference/v2-introduction>
- Import: `import { firecrawl } from '0-integrations/catalogue/firecrawl'`
- Categories: search
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Typed module: [`0-integrations/firecrawl`](../modules/firecrawl.md)
- Base URL: `https://api.firecrawl.dev`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.firecrawl` holds OAuth client + pinned `values`.

## Sign-in

### OAuth 2

The user consents at `https://www.firecrawl.dev/api/oauth/authorize`; the code is exchanged at `https://www.firecrawl.dev/api/oauth/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/firecrawl`.
- Scopes: `firecrawl:global`, `offline_access`.
- Refresh: `https://www.firecrawl.dev/api/oauth/token`.
- Revoke: RFC 7009 at `https://www.firecrawl.dev/api/oauth/revoke`, sending refresh token.

### Key

Use `signInWith(firecrawl, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | For your own Firecrawl team, from the dashboard: Firecrawl asks an app where each person connects their own account to use OAuth. |

## Operations

See the [typed module](../modules/firecrawl.md) for its methods.

Use [the client](../modules/client.md) for raw requests via `api.json(path)`.
