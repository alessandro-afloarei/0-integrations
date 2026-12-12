# Granola

Generated from [`src/catalogue/granola.ts`](../../src/catalogue/granola.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.granola.ai/introduction>
- Id: `granola`, imported from `0-integrations/catalogue/granola`
- Categories: meetings
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- [Typed module `0-integrations/granola`](../modules/granola.md)
- Base URL: `https://public-api.granola.ai/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

The handler saves this key without a provider check and returns `unverified: true`. Check it with a provider call before relying on it.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  |  |

## Operations

See the [typed module](../modules/granola.md) for its methods.

Use [the client](../modules/client.md) for raw requests with `api.json(path)`.
