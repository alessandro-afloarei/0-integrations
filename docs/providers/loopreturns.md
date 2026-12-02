# Loop Returns

Generated from [`src/catalogue/loopreturns.ts`](../../src/catalogue/loopreturns.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.loopreturns.com/api-reference/authentication.md>
- Id: `loopreturns`, imported from `0-integrations/catalogue/loopreturns`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.loopreturns.com/api`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call in the `x-authorization` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | Generate it in the Loop Admin under Returns Management \> Tools \& integrations \> Developer Tools, with the Returns scope alone. Loop has no read-only returns key: the Returns scope also processes returns (which fulfils their remaining outcomes, such as placing exchange orders or creating gift cards), cancels, closes and flags them, removes their line items, writes notes and fraud reports, grades items and assesses their dispositions. The key also reads each return's shopper email and shipping country, and its label, status-page and QR code links. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.returns.list(…)`

`GET /2026-10/warehouse/return/list` · [docs](<https://docs.loopreturns.com/api-reference/latest/return-data/detailed-returns-list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `paginate` | query | `true` | yes | Pages the list. |
| `pageSize` | query | an integer | no | Returns a page: 100 by default, at most 750. |
| `from` | query | a string | no | The start, as 2022-01-01T00:00:00.000Z. |
| `to` | query | a string | no | The end; read only beside `from`. |
| `filter` | query | a string, one of `created_at`, `updated_at` | no |  |
| `state` | query | a string, one of `open`, `closed`, `cancelled`, `expired`, `review` | no | Open, closed and expired returns when left out. |

Yields each record: an object with `id` (a string), `state?` (a string), `created_at?` (a string), `updated_at?` (a string), `total?` (a string), `currency?` (a string), `order_id?` (a string), `order_name?` (a string).

Paged (`nextUrl`), read with `for await`.

### `api.returns.get(…)`

`GET /2026-10/warehouse/return/details` · [docs](<https://docs.loopreturns.com/api-reference/latest/return-data/get-return-details>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `return_id` | query | an integer | no |  |
| `order_id` | query | an integer | no | The commerce provider's order id. |
| `order_name` | query | a string | no | The commerce provider's order name. |

Give every argument of at least one set: `return_id`; or `order_id`; or `order_name`.

Returns an object with `id` (an integer), `state?` (a string), `created_at?` (a string), `updated_at?` (a string), `total?` (a string), `currency?` (a string), `order_id?` (an integer), `order_name?` (a string).

## Webhook

HMAC-SHA256 of the raw body, base64, in the `x-loop-signature` header.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/loopreturns`.
