# EasyPost

Generated from [`src/catalogue/easypost.ts`](../../src/catalogue/easypost.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.easypost.com/docs/authentication>
- Import: `import { easypost } from '0-integrations/catalogue/easypost'`
- Categories: ecommerce
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.easypost.com/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{apiKey}` and an empty password; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | Production API key | the user, secret | For your own EasyPost account: EasyPost's agreement does not let a customer permit third parties to use its services. A Production API key from the Dashboard's API Keys page, which opens once the account has a Wallet and a ship-from address (a Test key cannot sign in: the Users API takes Production keys only). It allows full account access: it can also buy labels and insurance, request refunds, schedule pickups, create trackers (billed past one per label purchased), add funds to the wallet from its payment method, add and delete payment methods, change the wallet's recharge settings, add, change and delete carrier accounts and webhooks, and create child users and their keys. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.shipments.list(…)`

`GET /shipments` · [docs](<https://docs.easypost.com/docs/shipments#retrieve-all-shipments>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `start_datetime` | query | `string` | no | Created after this time; 1 month ago by default. |
| `end_datetime` | query | `string` | no | Created before this time; the end of today by default. |
| `purchased` | query | `boolean` | no | Purchased shipments only; true by default. |
| `page_size` | query | `integer` | no | 20 by default, at most 100. |

Yields `{ id: string; status?: string; mode?: string; tracking_code?: string; is_return?: boolean; refund_status?: string; created_at?: string; updated_at?: string }`.

Paged (`last`), read with `for await`.

### `api.shipments.get(…)`

`GET /shipments/{id}` · [docs](<https://docs.easypost.com/docs/shipments#retrieve-a-shipment>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes | The shipment's id (shp\_…) or its reference. |

Returns `{ id: string; status?: string; mode?: string; tracking_code?: string; is_return?: boolean; refund_status?: string; created_at?: string; updated_at?: string }`.

### `api.carrierAccounts.list(…)`

`GET /carrier_accounts` · [docs](<https://docs.easypost.com/docs/carrier-accounts#retrieve-all-carrieraccounts>)

Returns `{ id: string; type?: string; readable?: string; description?: string; reference?: string; billing_type?: string; created_at?: string; updated_at?: string }[]`.

## Webhook

HTTP Basic: `authorization` is `Basic ` + base64(`user:password`).

Webhook endpoint: `<baseUrl>/webhooks/easypost`.
