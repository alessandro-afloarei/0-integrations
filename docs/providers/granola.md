# Granola

Generated from [`src/catalogue/granola.ts`](../../src/catalogue/granola.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.granola.ai/introduction>
- Import: `import { granola } from '0-integrations/catalogue/granola'`
- Categories: meetings
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Typed module: [`0-integrations/granola`](../modules/granola.md)
- Base URL: `https://public-api.granola.ai/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

The handler saves this key without a provider check and returns `unverified: true`. Check it with a provider call before relying on it.

| Field | Title | Entered by |
|---|---|---|
| `apiKey` | API key | the user, secret |

## Operations

See the [typed module](../modules/granola.md) for its methods.

Use [the client](../modules/client.md) for raw requests via `api.json(path)`.
