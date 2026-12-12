# SerpApi

Generated from [`src/catalogue/serpapi.ts`](../../src/catalogue/serpapi.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://serpapi.com/account-api>
- Id: `serpapi`, imported from `0-integrations/catalogue/serpapi`
- Categories: search
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://serpapi.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.

## Sign-in

### Key

The person enters a key, sent on every call in the query, `api_key`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  |  |

## Operations

Use [the client](../modules/client.md) for raw requests with `api.json(path)`.
