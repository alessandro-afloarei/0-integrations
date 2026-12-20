# Breakcold

Generated from [`src/catalogue/breakcold.ts`](../../src/catalogue/breakcold.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.breakcold.com/api/authentication>
- Import: `import { breakcold } from '0-integrations/catalogue/breakcold'`
- Categories: crm
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Typed module: [`0-integrations/breakcold`](../modules/breakcold.md)
- Base URL: `https://rest.breakcold.com/api/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by |
|---|---|---|
| `apiKey` | API key | the user, secret |

## Operations

See the [typed module](../modules/breakcold.md) for its methods.

Use [the client](../modules/client.md) for raw requests via `api.json(path)`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}` (hex) in `x-webhook-signature` after `sha256=`.
Timestamp in `x-webhook-timestamp` (signed, age unchecked).
Deduped on body `eventId`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/breakcold`.
