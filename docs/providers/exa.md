# Exa

Generated from [`src/catalogue/exa.ts`](../../src/catalogue/exa.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://exa.ai/docs/reference/search>
- Id: `exa`, imported from `0-integrations/catalogue/exa`
- Categories: search
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- [Typed module `0-integrations/exa`](../modules/exa.md)
- Base URL: `https://api.exa.ai`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.

## Sign-in

### Key

The person enters a key, sent on every call in the `x-api-key` header: nothing to refresh or revoke.

The handler saves this key without a provider check and returns `unverified: true`. Check it with a provider call before relying on it.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  |  |

## Operations

See the [typed module](../modules/exa.md) for its methods.

Use [the client](../modules/client.md) for raw requests with `api.json(path)`.
