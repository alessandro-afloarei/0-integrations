# SerpApi

Generated from [`src/catalogue/serpapi.ts`](../../src/catalogue/serpapi.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://serpapi.com/account-api>
- Id: `serpapi`, imported from `0-integrations/catalogue/serpapi`
- Categories: search
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://serpapi.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### Key

The person enters a key, sent on every call in the query, `api_key`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  |  |

## Operations

None declared: `api.json(path)` calls the provider.
