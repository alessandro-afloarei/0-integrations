# Fathom

Generated from [`src/catalogue/fathom.ts`](../../src/catalogue/fathom.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.fathom.ai/quickstart>
- Import: `import { fathom } from '0-integrations/catalogue/fathom'`
- Categories: meetings
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Typed module: [`0-integrations/fathom`](../modules/fathom.md)
- Base URL: `https://api.fathom.ai/external/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.

## Sign-in

### Key

The user enters a key, sent on every call in the `x-api-key` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | For your own Fathom account, from User Settings, then API Access: Fathom asks an app other people install to use OAuth. The key reads the meetings you recorded or that were shared with you or your team. |

## Operations

See the [typed module](../modules/fathom.md) for its methods.

Use [the client](../modules/client.md) for raw requests via `api.json(path)`.
