# Xendit

Generated from [`src/catalogue/xendit.ts`](../../src/catalogue/xendit.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.xendit.co/apidocs/quick-setup>
- Import: `import { xendit } from '0-integrations/catalogue/xendit'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.xendit.co`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{secretKey}` and an empty password; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `secretKey` | Secret API key | the user, secret | A secret key from Settings, then API Keys, in test or live mode, with the Transaction Read permission, which sign-in reads, and Write where your calls create or update customers. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.customers.search(…)`

`GET /customers` · [docs](<https://docs.xendit.co/apidocs/get-customers-list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `reference_id` | query | `string` | yes | Your identifier for the customer. |

Returns `{ data: { id: string; reference_id?: string; type?: string; email?: string; individual_detail?: { given_names?: string; surname?: string }; business_detail?: { business_name?: string }; created?: string; updated?: string }[] }`.

### `api.customers.get(…)`

`GET /customers/{customer_id}` · [docs](<https://docs.xendit.co/apidocs/get-customer-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `customer_id` | path | `string` | yes |

Returns `{ id: string; reference_id?: string; type?: string; email?: string; individual_detail?: { given_names?: string; surname?: string }; business_detail?: { business_name?: string }; created?: string; updated?: string }`.

### `api.customers.create(…)`

`POST /customers` · [docs](<https://docs.xendit.co/apidocs/create-customer-request>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `reference_id` | body | `string` | yes | Your identifier for the customer. |
| `type` | body | `string` (`INDIVIDUAL`, `BUSINESS`) | yes |  |
| `individual_detail` | body | `{ given_names: string; surname?: string }` | no | Required when type is INDIVIDUAL. |
| `business_detail` | body | `{ business_name: string; trading_name?: string }` | no | Required when type is BUSINESS. |
| `email` | body | `string` | no |  |
| `mobile_number` | body | `string` | no | E.164 or a local format. |
| `phone_number` | body | `string` | no | E.164 or a local format. |
| `description` | body | `string` | no |  |

Returns `{ id: string; reference_id?: string; type?: string; email?: string; individual_detail?: { given_names?: string; surname?: string }; business_detail?: { business_name?: string }; created?: string; updated?: string }`.

Takes an [`idempotencyKey`](../modules/client.md#a-write-that-is-made-once) of up to 100 characters, sent as `idempotency-key`.

### `api.customers.update(…)`

`PATCH /customers/{customer_id}` · [docs](<https://docs.xendit.co/apidocs/update-customer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | path | `string` | yes |  |
| `individual_detail` | body | `{ given_names: string; surname?: string }` | no | Required when type is INDIVIDUAL. |
| `business_detail` | body | `{ business_name: string; trading_name?: string }` | no | Required when type is BUSINESS. |
| `email` | body | `string` | no |  |
| `mobile_number` | body | `string` | no | E.164 or a local format. |
| `phone_number` | body | `string` | no | E.164 or a local format. |
| `description` | body | `string` | no |  |

Returns `{ id: string; reference_id?: string; type?: string; email?: string; individual_detail?: { given_names?: string; surname?: string }; business_detail?: { business_name?: string }; created?: string; updated?: string }`.

### `api.transactions.list(…)`

`GET /transactions` · [docs](<https://docs.xendit.co/apidocs/list-transactions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `types` | query | `string` | no | PAYMENT, REFUND, DISBURSEMENT and more. |
| `statuses` | query | `string` (`PENDING`, `SUCCESS`, `FAILED`, `VOIDED`, `REVERSED`) | no |  |
| `reference_id` | query | `string` | no | An exact match, case sensitive. |
| `currency` | query | `string` | no |  |
| `created[gte]` | query | `string` | no |  |
| `created[lte]` | query | `string` | no |  |
| `limit` | query | `number` | no | 10 by default. |

Yields `{ id: string; type?: string; status?: string; reference_id?: string; currency?: string; amount?: number; created?: string; updated?: string }`.

Paged (`last`), read with `for await`.

### `api.transactions.get(…)`

`GET /transactions/{transaction_id}` · [docs](<https://docs.xendit.co/apidocs/get-transaction>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `transaction_id` | path | `string` | yes |

Returns `{ id: string; type?: string; status?: string; reference_id?: string; currency?: string; amount?: number; created?: string; updated?: string }`.

## Webhook

Header `x-callback-token` matches the shared secret.

Webhook endpoint: `<baseUrl>/webhooks/xendit`.
