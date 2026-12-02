# Freshsales

Generated from [`src/catalogue/freshsales.ts`](../../src/catalogue/freshsales.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.freshworks.com/crm/api/#authentication>
- Id: `freshsales`, imported from `0-integrations/catalogue/freshsales`
- Categories: crm
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}/crm/sales/api`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call in the `authorization` header as `Token token={token}`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Bundle alias host | the person |  |  | The host of the bundle alias shown below your API key under Profile Settings, then API Settings: widgetz.myfreshworks.com, or widgetz.freshworks.com for an account migrated from Freshsales Classic. |
| `apiKey` | API key | the person, secret |  |  | Your API key, under Profile Settings, then API Settings. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.contacts.list(…)`

`GET /contacts/view/{view_id}` · [docs](<https://developers.freshworks.com/crm/api/#list_all_contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `view_id` | path | a number | yes | A view id from the matching /filters list. |

Yields each record: an object with `id` (a number), `first_name?` (a string), `last_name?` (a string), `display_name?` (a string), `email?` (a string), `owner_id?` (a number), `created_at?` (a string), `updated_at?` (a string).

Paged (`page`), read with `for await`.

### `api.contacts.search(…)`

`POST /filtered_search/contact` · [docs](<https://developers.freshworks.com/crm/api/#search>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter_rule` | body | a list, each an object with `attribute` (a string), `operator` (a string), `value` (any JSON value) | no | Exact-match rules, such as { attribute: "contact\_email.email", operator: "is\_in", value: "a@b.test" }. |

Returns an object with `contacts` (a list, each an object with `id` (a number), `first_name?` (a string), `last_name?` (a string), `display_name?` (a string), `email?` (a string), `owner_id?` (a number), `created_at?` (a string), `updated_at?` (a string)), `meta?` (an object with `total_pages?` (a number), `total?` (a number)).

### `api.contacts.get(…)`

`GET /contacts/{id}` · [docs](<https://developers.freshworks.com/crm/api/#view_a_contact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a number | yes |  |

Returns an object with `contact` (an object with `id` (a number), `first_name?` (a string), `last_name?` (a string), `display_name?` (a string), `email?` (a string), `owner_id?` (a number), `created_at?` (a string), `updated_at?` (a string)), or `null` when it is not found.

### `api.contacts.create(…)`

`POST /contacts` · [docs](<https://developers.freshworks.com/crm/api/#create_contact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contact` | body | an object with `first_name?` (a string), `last_name?` (a string), `email?` (a string), `mobile_number?` (a string), `twitter?` (a string), `external_id?` (a string), `job_title?` (a string), `owner_id?` (a number) | yes | The contact. |

Give every argument of at least one set: `contact.email`; or `contact.mobile_number`; or `contact.twitter`; or `contact.external_id`.

Returns an object with `contact` (an object with `id` (a number), `first_name?` (a string), `last_name?` (a string), `display_name?` (a string), `email?` (a string), `owner_id?` (a number), `created_at?` (a string), `updated_at?` (a string)).

### `api.contacts.update(…)`

`PUT /contacts/{id}` · [docs](<https://developers.freshworks.com/crm/api/#update_a_contact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a number | yes |  |
| `contact` | body | an object with `first_name?` (a string), `last_name?` (a string), `email?` (a string), `mobile_number?` (a string), `twitter?` (a string), `external_id?` (a string), `job_title?` (a string), `owner_id?` (a number) | yes | The contact. |

Returns an object with `contact` (an object with `id` (a number), `first_name?` (a string), `last_name?` (a string), `display_name?` (a string), `email?` (a string), `owner_id?` (a number), `created_at?` (a string), `updated_at?` (a string)).

### `api.accounts.list(…)`

`GET /sales_accounts/view/{view_id}` · [docs](<https://developers.freshworks.com/crm/api/#list_all_accounts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `view_id` | path | a number | yes | A view id from the matching /filters list. |

Yields each record: an object with `id` (a number), `name?` (a string), `website?` (a string), `owner_id?` (a number), `parent_sales_account_id?` (a number), `created_at?` (a string), `updated_at?` (a string).

Paged (`page`), read with `for await`.

### `api.deals.list(…)`

`GET /deals/view/{view_id}` · [docs](<https://developers.freshworks.com/crm/api/#list_all_deals>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `view_id` | path | a number | yes | A view id from the matching /filters list. |

Yields each record: an object with `id` (a number), `name?` (a string), `amount?` (any JSON value), `sales_account_id?` (a number), `deal_stage_id?` (a number), `owner_id?` (a number), `expected_close?` (a string), `created_at?` (a string).

Paged (`page`), read with `for await`.
