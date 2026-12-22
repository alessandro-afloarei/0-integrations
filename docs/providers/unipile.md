# Unipile

Generated from [`src/catalogue/unipile.ts`](../../src/catalogue/unipile.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.unipile.com/v2.0/docs/api-keys>
- Import: `import { unipile } from '0-integrations/catalogue/unipile'`
- Categories: mail, calendar
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Typed module: [`0-integrations/unipile`](../modules/unipile.md)
- Base URL: `https://api.unipile.com/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.

## Sign-in

### Key

The user enters a key, sent on every call in the `x-api-key` header; nothing to refresh or revoke.

| Field | Title | Entered by |
|---|---|---|
| `apiKey` | API key | the user, secret |

## Operations

See the [typed module](../modules/unipile.md) for its methods.

Use [the client](../modules/client.md) for raw requests via `api.json(path)`.
