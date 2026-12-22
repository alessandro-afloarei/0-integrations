# Lusha

Generated from [`src/catalogue/lusha.ts`](../../src/catalogue/lusha.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.lusha.com/authentication>
- Import: `import { lusha } from '0-integrations/catalogue/lusha'`
- Categories: sales
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Typed module: [`0-integrations/lusha`](../modules/lusha.md)
- Base URL: `https://api.lusha.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.

## Sign-in

### Key

The user enters a key, sent on every call in the `api_key` header; nothing to refresh or revoke.

| Field | Title | Entered by |
|---|---|---|
| `apiKey` | API key | the user, secret |

## Operations

See the [typed module](../modules/lusha.md) for its methods.

Use [the client](../modules/client.md) for raw requests via `api.json(path)`.
