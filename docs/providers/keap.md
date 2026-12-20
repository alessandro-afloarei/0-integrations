# Keap

Generated from [`src/catalogue/keap.ts`](../../src/catalogue/keap.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.keap.com/docs/resources/personal-access-tokens>
- Import: `import { keap } from '0-integrations/catalogue/keap'`
- Categories: crm
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.infusionsoft.com/crm/rest/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | For your own Keap account: an app that calls the API for other Keap users uses Keap's OAuth 2.0, which needs an approved developer app and which this connection does not offer. In Keap, open API Settings and add a key, and copy it at once: it is shown in full only once. Use a Personal Access Token, which acts as the user who made it, with that user's visibility and edit permissions; a Service Account Key, which only admins can make, grants admin-level access to all stored data, so use it only when a token's scope is not enough. Either key works against every Keap API endpoint, so it can also email contacts, charge a saved payment method against an order, add contacts to automation sequences and delete records, as far as its user may; this connection only reads contacts, companies and opportunities and creates contacts. A key reaches its one Keap application, at 10 queries a second, 240 a minute and 30,000 a day. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://developer.keap.com/docs/api/keap/list-contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | query | `string` | no | A filter such as `email==john*` or `given_name==Mar*`; see the page for every field. |
| `page_size` | query | `integer` | no | Items per page, from 0 to 1000. |
| `page_token` | query | `string` | no | Page token. |
| `order_by` | query | `string` | no | A field and a direction (`asc` or `desc`); see the page for each list's fields. |

Require at least one set: `filter`; or `page_size`; or `page_token`.

Returns `{ contacts?: { id: string; given_name?: string; family_name?: string; email_addresses?: { email?: string; field?: string }[]; company?: { id?: string; company_name?: string }; owner_id?: string; create_time?: string; update_time?: string }[]; next_page_token?: string }`.

### `api.contacts.get(…)`

`GET /contacts/{contact_id}` · [docs](<https://developer.keap.com/docs/api/keap/get-contact>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `contact_id` | path | `string` | yes |

Returns `{ id: string; given_name?: string; family_name?: string; email_addresses?: { email?: string; field?: string }[]; company?: { id?: string; company_name?: string }; owner_id?: string; create_time?: string; update_time?: string }` (or `null` on 404).

### `api.contacts.create(…)`

`POST /contacts` · [docs](<https://developer.keap.com/docs/api/keap/create-contact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `given_name` | body | `string` | no |  |
| `family_name` | body | `string` | no |  |
| `job_title` | body | `string` | no |  |
| `email_addresses` | body | `{ email?: string; field?: string }[]` | no | `field` is EMAIL1, EMAIL2 or EMAIL3. |
| `phone_numbers` | body | `{ number?: string; type?: string; field?: string }[]` | no | `field` is PHONE1 to PHONE5. |
| `company` | body | `{ id?: string }` | no | The company's id. |

Require at least one set: `email_addresses`; or `phone_numbers`.

Returns `{ id: string; given_name?: string; family_name?: string; email_addresses?: { email?: string; field?: string }[]; company?: { id?: string; company_name?: string }; owner_id?: string; create_time?: string; update_time?: string }`.

### `api.companies.list(…)`

`GET /companies` · [docs](<https://developer.keap.com/docs/api/keap/list-companies>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | query | `string` | no | A filter such as `company_name==Company` or `name==smith*`; see the page for every field. |
| `page_size` | query | `integer` | no | Items per page, from 0 to 1000. |
| `page_token` | query | `string` | no | Page token. |
| `order_by` | query | `string` | no | A field and a direction (`asc` or `desc`); see the page for each list's fields. |

Require at least one set: `filter`; or `page_size`; or `page_token`.

Returns `{ companies?: { id: string; company_name?: string; website?: string; owner_id?: string; create_time?: string; update_time?: string }[]; next_page_token?: string }`.

### `api.opportunities.list(…)`

`GET /opportunities` · [docs](<https://developer.keap.com/docs/api/keap/list-opportunities>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | query | `string` | no | A filter such as `opportunity_title==Deal*` or `stage_id`; see the page for every field. |
| `page_size` | query | `integer` | no | Items per page, from 0 to 1000. |
| `page_token` | query | `string` | no | Page token. |
| `order_by` | query | `string` | no | A field and a direction (`asc` or `desc`); see the page for each list's fields. |

Require at least one set: `filter`; or `page_size`; or `page_token`.

Returns `{ opportunities?: { id: string; opportunity_title: string; contact: { id?: string }; stage: { id?: string; name?: string }; user?: { id?: string }; estimated_close_time?: string; created_time?: string; last_updated_time?: string }[]; next_page_token?: string }`.
