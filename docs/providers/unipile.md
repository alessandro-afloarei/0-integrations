# Unipile

Generated from [`src/catalogue/unipile.ts`](../../src/catalogue/unipile.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.unipile.com/v2.0/docs/api-keys>
- Id: `unipile`, imported from `0-integrations/catalogue/unipile`
- Categories: mail, calendar
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- [Typed module `0-integrations/unipile`](../modules/unipile.md)
- Base URL: `https://api.unipile.com/v2`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.

## Sign-in

### Key

The person enters a key, sent on every call in the `x-api-key` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  |  |

## Operations

See the [typed module](../modules/unipile.md) for its methods.

Use [the client](../modules/client.md) for raw requests with `api.json(path)`.
