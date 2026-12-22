# Fireflies

Generated from [`src/catalogue/fireflies.ts`](../../src/catalogue/fireflies.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.fireflies.ai/fundamentals/authorization>
- Import: `import { fireflies } from '0-integrations/catalogue/fireflies'`
- Categories: meetings
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Typed module: [`0-integrations/fireflies`](../modules/fireflies.md)
- Base URL: `https://api.fireflies.ai/graphql`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by |
|---|---|---|
| `apiKey` | API key | the user, secret |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.user(…)`

GraphQL (`POST` to base) · [docs](<https://docs.fireflies.ai/graphql-api/query/user>)

```graphql
query FirefliesUser { user { user_id email name } }
```

Returns `{ data: { user: { user_id: string; email?: string; name?: string } } }`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-hub-signature` after `sha256=`.

Webhook endpoint: `<baseUrl>/webhooks/fireflies`.
