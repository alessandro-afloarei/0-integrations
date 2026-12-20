# Givebutter

Generated from [`src/catalogue/givebutter.ts`](../../src/catalogue/givebutter.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.givebutter.com/api-reference/authentication>
- Import: `import { givebutter } from '0-integrations/catalogue/givebutter'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.givebutter.com/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | Under Settings, then Integrations, then API Keys; it is shown once. Sign-in reads your campaigns with it. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://docs.givebutter.com/api-reference/contacts/list-all-contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | `string` | no |  |
| `type` | query | `string` (`individual`, `company`) | no |  |
| `per_page` | query | `integer` | no | 20 by default; more than 100 is an error. |

Yields `{ id: unknown; type?: string; first_name?: string; last_name?: string; company_name?: string; primary_email?: string; primary_phone?: string; created_at?: string }`.

Paged (`page`), read with `for await`.

### `api.contacts.get(…)`

`GET /contacts/{contact}` · [docs](<https://docs.givebutter.com/api-reference/contacts/get-a-contact>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `contact` | path | `integer` | yes |

Returns `{ id: unknown; type?: string; first_name?: string; last_name?: string; company_name?: string; primary_email?: string; primary_phone?: string; created_at?: string }`.

### `api.contacts.create(…)`

`POST /contacts` · [docs](<https://docs.givebutter.com/api-reference/contacts/create-a-contact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `first_name` | body | `string` | no | At most 255 characters. |
| `last_name` | body | `string` | no | At most 255 characters. |
| `company_name` | body | `string` | no | At most 255 characters. |
| `primary_email` | body | `string` | no |  |
| `primary_phone` | body | `string` | no |  |
| `type` | body | `string` (`individual`, `company`) | no |  |
| `address_1` | body | `string` | no | At most 255 characters. |
| `address_2` | body | `string` | no | At most 255 characters. |
| `city` | body | `string` | no | At most 255 characters. |
| `state` | body | `string` | no | At most 255 characters. |
| `zipcode` | body | `string` | no | At most 255 characters. |
| `country` | body | `string` | no |  |

Returns `{ id: unknown; type?: string; first_name?: string; last_name?: string; company_name?: string; primary_email?: string; primary_phone?: string; created_at?: string }`.

### `api.transactions.list(…)`

`GET /transactions` · [docs](<https://docs.givebutter.com/api-reference/transactions/list-all-transactions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `transactedAfter` | query | `string` | no | An ISO 8601 date and time. |
| `transactedBefore` | query | `string` | no | An ISO 8601 date and time. |
| `per_page` | query | `integer` | no | 20 by default; more than 100 is an error. |

Yields `{ id: string; contact_id?: string; campaign_id?: string; status?: string; amount?: number; currency?: string; transacted_at?: string; created_at?: string }`.

Paged (`page`), read with `for await`.

### `api.transactions.get(…)`

`GET /transactions/{transaction}` · [docs](<https://docs.givebutter.com/api-reference/transactions/get-a-transaction>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `transaction` | path | `string` | yes |

Returns `{ id: string; contact_id?: string; campaign_id?: string; status?: string; amount?: number; currency?: string; transacted_at?: string; created_at?: string }`.

### `api.plans.list(…)`

`GET /plans` · [docs](<https://docs.givebutter.com/api-reference/recurring-plans/list-all-recurring-plans>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | 20 by default; more than 100 is an error. |

Yields `{ id: string; contact_id?: string; frequency?: string; status?: string; amount?: string; start_at?: string; next_bill_date?: string; created_at?: string }`.

Paged (`page`), read with `for await`.

### `api.plans.get(…)`

`GET /plans/{plan}` · [docs](<https://docs.givebutter.com/api-reference/recurring-plans/get-a-recurring-plan>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `plan` | path | `string` | yes |

Returns `{ id: string; contact_id?: string; frequency?: string; status?: string; amount?: string; start_at?: string; next_bill_date?: string; created_at?: string }`.

### `api.payouts.list(…)`

`GET /payouts` · [docs](<https://docs.givebutter.com/api-reference/payouts/list-all-payouts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | 20 by default; more than 100 is an error. |

Yields `{ id: string; campaign_id?: string; status?: string; amount?: number; payout?: number; currency?: string; paid_at?: string; created_at?: string }`.

Paged (`page`), read with `for await`.

### `api.payouts.get(…)`

`GET /payouts/{payout}` · [docs](<https://docs.givebutter.com/api-reference/payouts/get-a-payout>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `payout` | path | `string` | yes |

Returns `{ id: string; campaign_id?: string; status?: string; amount?: number; payout?: number; currency?: string; paid_at?: string; created_at?: string }`.
