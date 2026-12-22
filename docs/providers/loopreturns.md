# Loop Returns

Generated from [`src/catalogue/loopreturns.ts`](../../src/catalogue/loopreturns.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.loopreturns.com/api-reference/authentication.md>
- Import: `import { loopreturns } from '0-integrations/catalogue/loopreturns'`
- Categories: ecommerce
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.loopreturns.com/api`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `x-authorization` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | Generate it in the Loop Admin under Returns Management \> Tools \& integrations \> Developer Tools, with the Returns scope alone. Loop has no read-only returns key: the Returns scope also processes returns (which fulfils their remaining outcomes, such as placing exchange orders or creating gift cards), cancels, closes and flags them, removes their line items, writes notes and fraud reports, grades items and assesses their dispositions. The key also reads each return's shopper email and shipping country, and its label, status-page and QR code links. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.returns.list(…)`

`GET /2026-10/warehouse/return/list` · [docs](<https://docs.loopreturns.com/api-reference/latest/return-data/detailed-returns-list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `paginate` | query | `"true"` | yes | Pages the list. |
| `pageSize` | query | `integer` | no | Returns a page: 100 by default, at most 750. |
| `from` | query | `string` | no | The start, as 2022-01-01T00:00:00.000Z. |
| `to` | query | `string` | no | The end; read only beside `from`. |
| `filter` | query | `string` (`created_at`, `updated_at`) | no |  |
| `state` | query | `string` (`open`, `closed`, `cancelled`, `expired`, `review`) | no | Open, closed and expired returns when left out. |

Yields `{ id: string; state?: string; created_at?: string; updated_at?: string; total?: string; currency?: string; order_id?: string; order_name?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.returns.get(…)`

`GET /2026-10/warehouse/return/details` · [docs](<https://docs.loopreturns.com/api-reference/latest/return-data/get-return-details>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `return_id` | query | `integer` | no |  |
| `order_id` | query | `integer` | no | The commerce provider's order id. |
| `order_name` | query | `string` | no | The commerce provider's order name. |

Require at least one set: `return_id`; or `order_id`; or `order_name`.

Returns `{ id: integer; state?: string; created_at?: string; updated_at?: string; total?: string; currency?: string; order_id?: integer; order_name?: string }`.

## Webhook

HMAC-SHA256 of the raw body (base64) in `x-loop-signature`.

Webhook endpoint: `<baseUrl>/webhooks/loopreturns`.
