# Freshsales

Generated from [`src/catalogue/freshsales.ts`](../../src/catalogue/freshsales.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.freshworks.com/crm/api/#authentication>
- Import: `import { freshsales } from '0-integrations/catalogue/freshsales'`
- Categories: crm
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}/crm/sales/api`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `authorization` header as `Token token={token}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `host` | Bundle alias host | the user | The host of the bundle alias shown below your API key under Profile Settings, then API Settings: widgetz.myfreshworks.com, or widgetz.freshworks.com for an account migrated from Freshsales Classic. |
| `apiKey` | API key | the user, secret | Your API key, under Profile Settings, then API Settings. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.contacts.list(…)`

`GET /contacts/view/{view_id}` · [docs](<https://developers.freshworks.com/crm/api/#list_all_contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `view_id` | path | `number` | yes | A view id from the matching /filters list. |

Yields `{ id: number; first_name?: string; last_name?: string; display_name?: string; email?: string; owner_id?: number; created_at?: string; updated_at?: string }`.

Paged (`page`), read with `for await`.

### `api.contacts.search(…)`

`POST /filtered_search/contact` · [docs](<https://developers.freshworks.com/crm/api/#search>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter_rule` | body | `{ attribute: string; operator: string; value: unknown }[]` | no | Exact-match rules, such as { attribute: "contact\_email.email", operator: "is\_in", value: "a@b.test" }. |

Returns `{ contacts: { id: number; first_name?: string; last_name?: string; display_name?: string; email?: string; owner_id?: number; created_at?: string; updated_at?: string }[]; meta?: { total_pages?: number; total?: number } }`.

### `api.contacts.get(…)`

`GET /contacts/{id}` · [docs](<https://developers.freshworks.com/crm/api/#view_a_contact>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `number` | yes |

Returns `{ contact: { id: number; first_name?: string; last_name?: string; display_name?: string; email?: string; owner_id?: number; created_at?: string; updated_at?: string } }` (or `null` on 404).

### `api.contacts.create(…)`

`POST /contacts` · [docs](<https://developers.freshworks.com/crm/api/#create_contact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contact` | body | `{ first_name?: string; last_name?: string; email?: string; mobile_number?: string; twitter?: string; external_id?: string; job_title?: string; owner_id?: number }` | yes | The contact. |

Require at least one set: `contact.email`; or `contact.mobile_number`; or `contact.twitter`; or `contact.external_id`.

Returns `{ contact: { id: number; first_name?: string; last_name?: string; display_name?: string; email?: string; owner_id?: number; created_at?: string; updated_at?: string } }`.

### `api.contacts.update(…)`

`PUT /contacts/{id}` · [docs](<https://developers.freshworks.com/crm/api/#update_a_contact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `number` | yes |  |
| `contact` | body | `{ first_name?: string; last_name?: string; email?: string; mobile_number?: string; twitter?: string; external_id?: string; job_title?: string; owner_id?: number }` | yes | The contact. |

Returns `{ contact: { id: number; first_name?: string; last_name?: string; display_name?: string; email?: string; owner_id?: number; created_at?: string; updated_at?: string } }`.

### `api.accounts.list(…)`

`GET /sales_accounts/view/{view_id}` · [docs](<https://developers.freshworks.com/crm/api/#list_all_accounts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `view_id` | path | `number` | yes | A view id from the matching /filters list. |

Yields `{ id: number; name?: string; website?: string; owner_id?: number; parent_sales_account_id?: number; created_at?: string; updated_at?: string }`.

Paged (`page`), read with `for await`.

### `api.deals.list(…)`

`GET /deals/view/{view_id}` · [docs](<https://developers.freshworks.com/crm/api/#list_all_deals>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `view_id` | path | `number` | yes | A view id from the matching /filters list. |

Yields `{ id: number; name?: string; amount?: unknown; sales_account_id?: number; deal_stage_id?: number; owner_id?: number; expected_close?: string; created_at?: string }`.

Paged (`page`), read with `for await`.
