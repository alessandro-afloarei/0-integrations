# Clay

Generated from [`src/catalogue/clay.ts`](../../src/catalogue/clay.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.clay.com/public-api/authentication>
- Import: `import { clay } from '0-integrations/catalogue/clay'`
- Categories: sales
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.clay.com/public/v0`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.

## Sign-in

### Key

The user enters a key, sent on every call in the `clay-api-key` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | Create it in Clay under API and CLI, then API keys. It acts as you in your workspace; searches count against the workspace's search limits. |

## Operations

Use [the client](../modules/client.md) for raw requests via `api.json(path)`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-clay-signature` after `sha256=`.

Webhook endpoint: `<baseUrl>/webhooks/clay`.
