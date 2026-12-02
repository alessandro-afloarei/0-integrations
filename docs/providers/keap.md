# Keap

Generated from [`src/catalogue/keap.ts`](../../src/catalogue/keap.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.keap.com/docs/resources/personal-access-tokens>
- Id: `keap`, imported from `0-integrations/catalogue/keap`
- Categories: crm
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.infusionsoft.com/crm/rest/v2`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Keap account: an app that calls the API for other Keap users uses Keap's OAuth 2.0, which needs an approved developer app and which this connection does not offer. In Keap, open API Settings and add a key, and copy it at once: it is shown in full only once. Use a Personal Access Token, which acts as the user who made it, with that user's visibility and edit permissions; a Service Account Key, which only admins can make, grants admin-level access to all stored data, so use it only when a token's scope is not enough. Either key works against every Keap API endpoint, so it can also email contacts, charge a saved payment method against an order, add contacts to automation sequences and delete records, as far as its user may; this connection only reads contacts, companies and opportunities and creates contacts. A key reaches its one Keap application, at 10 queries a second, 240 a minute and 30,000 a day. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://developer.keap.com/docs/api/keap/list-contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | query | a string | no | A filter such as `email==john*` or `given_name==Mar*`; see the page for every field. |
| `page_size` | query | an integer | no | Items per page, from 0 to 1000. |
| `page_token` | query | a string | no | Page token. |
| `order_by` | query | a string | no | A field and a direction (`asc` or `desc`); see the page for each list's fields. |

Give every argument of at least one set: `filter`; or `page_size`; or `page_token`.

Returns an object with `contacts?` (a list, each an object with `id` (a string), `given_name?` (a string), `family_name?` (a string), `email_addresses?` (a list, each an object with `email?` (a string), `field?` (a string)), `company?` (an object with `id?` (a string), `company_name?` (a string)), `owner_id?` (a string), `create_time?` (a string), `update_time?` (a string)), `next_page_token?` (a string).

### `api.contacts.get(…)`

`GET /contacts/{contact_id}` · [docs](<https://developer.keap.com/docs/api/keap/get-contact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contact_id` | path | a string | yes |  |

Returns an object with `id` (a string), `given_name?` (a string), `family_name?` (a string), `email_addresses?` (a list, each an object with `email?` (a string), `field?` (a string)), `company?` (an object with `id?` (a string), `company_name?` (a string)), `owner_id?` (a string), `create_time?` (a string), `update_time?` (a string), or `null` when it is not found.

### `api.contacts.create(…)`

`POST /contacts` · [docs](<https://developer.keap.com/docs/api/keap/create-contact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `given_name` | body | a string | no |  |
| `family_name` | body | a string | no |  |
| `job_title` | body | a string | no |  |
| `email_addresses` | body | a list, each an object with `email?` (a string), `field?` (a string) | no | `field` is EMAIL1, EMAIL2 or EMAIL3. |
| `phone_numbers` | body | a list, each an object with `number?` (a string), `type?` (a string), `field?` (a string) | no | `field` is PHONE1 to PHONE5. |
| `company` | body | an object with `id?` (a string) | no | The company's id. |

Give every argument of at least one set: `email_addresses`; or `phone_numbers`.

Returns an object with `id` (a string), `given_name?` (a string), `family_name?` (a string), `email_addresses?` (a list, each an object with `email?` (a string), `field?` (a string)), `company?` (an object with `id?` (a string), `company_name?` (a string)), `owner_id?` (a string), `create_time?` (a string), `update_time?` (a string).

### `api.companies.list(…)`

`GET /companies` · [docs](<https://developer.keap.com/docs/api/keap/list-companies>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | query | a string | no | A filter such as `company_name==Company` or `name==smith*`; see the page for every field. |
| `page_size` | query | an integer | no | Items per page, from 0 to 1000. |
| `page_token` | query | a string | no | Page token. |
| `order_by` | query | a string | no | A field and a direction (`asc` or `desc`); see the page for each list's fields. |

Give every argument of at least one set: `filter`; or `page_size`; or `page_token`.

Returns an object with `companies?` (a list, each an object with `id` (a string), `company_name?` (a string), `website?` (a string), `owner_id?` (a string), `create_time?` (a string), `update_time?` (a string)), `next_page_token?` (a string).

### `api.opportunities.list(…)`

`GET /opportunities` · [docs](<https://developer.keap.com/docs/api/keap/list-opportunities>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | query | a string | no | A filter such as `opportunity_title==Deal*` or `stage_id`; see the page for every field. |
| `page_size` | query | an integer | no | Items per page, from 0 to 1000. |
| `page_token` | query | a string | no | Page token. |
| `order_by` | query | a string | no | A field and a direction (`asc` or `desc`); see the page for each list's fields. |

Give every argument of at least one set: `filter`; or `page_size`; or `page_token`.

Returns an object with `opportunities?` (a list, each an object with `id` (a string), `opportunity_title` (a string), `contact` (an object with `id?` (a string)), `stage` (an object with `id?` (a string), `name?` (a string)), `user?` (an object with `id?` (a string)), `estimated_close_time?` (a string), `created_time?` (a string), `last_updated_time?` (a string)), `next_page_token?` (a string).
