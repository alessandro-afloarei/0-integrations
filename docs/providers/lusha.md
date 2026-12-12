# Lusha

Generated from [`src/catalogue/lusha.ts`](../../src/catalogue/lusha.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.lusha.com/authentication>
- Id: `lusha`, imported from `0-integrations/catalogue/lusha`
- Categories: sales
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- [Typed module `0-integrations/lusha`](../modules/lusha.md)
- Base URL: `https://api.lusha.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.

## Sign-in

### Key

The person enters a key, sent on every call in the `api_key` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  |  |

## Operations

See the [typed module](../modules/lusha.md) for its methods.

Use [the client](../modules/client.md) for raw requests with `api.json(path)`.
