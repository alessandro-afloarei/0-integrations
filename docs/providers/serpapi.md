# SerpApi

Generated from [`src/catalogue/serpapi.ts`](../../src/catalogue/serpapi.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://serpapi.com/account-api>
- Import: `import { serpapi } from '0-integrations/catalogue/serpapi'`
- Categories: search
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://serpapi.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.

## Sign-in

### Key

The user enters a key, sent on every call in the query, `api_key`; nothing to refresh or revoke.

| Field | Title | Entered by |
|---|---|---|
| `apiKey` | API key | the user, secret |

## Operations

Use [the client](../modules/client.md) for raw requests via `api.json(path)`.
