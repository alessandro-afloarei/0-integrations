# Baremetrics

Generated from [`src/catalogue/baremetrics.ts`](../../src/catalogue/baremetrics.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.baremetrics.com/reference/authentication>
- Id: `baremetrics`, imported from `0-integrations/catalogue/baremetrics`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Environment | the person | `api.baremetrics.com` | `api.baremetrics.com`, `api-sandbox.baremetrics.com` | Production, or the sandbox for testing: each has its own API key. |
| `apiKey` | API key | the person, secret |  |  | Your API key from Settings, API (the sandbox shows its own). |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.sources.list(…)`

`GET /sources` · [docs](<https://developers.baremetrics.com/reference/sources>)

Returns an object with `sources` (a list, each an object with `id` (a string), `provider?` (a string)).

### `api.customers.list(…)`

`GET /{source_id}/customers` · [docs](<https://developers.baremetrics.com/reference/list-customers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `source_id` | path | a string | yes | The source the object belongs to: an id from sources.list. |
| `search` | query | a string | no | Matches the oid, email, notes and name. |
| `per_page` | query | an integer | no | 30 by default, 200 at most. |
| `page` | query | an integer | no | The page to answer (no page says whether they count from 0 or 1). |

Returns an object with `customers` (a list, each an object with `oid` (a string), `source_id?` (a string), `name?` (a string), `email?` (a string), `notes?` (a string), `created?` (an integer), `is_active?` (a boolean), `current_mrr?` (an integer)), `meta?` (an object with `pagination?` (an object with `has_more?` (a boolean), `page?` (an integer), `per_page?` (an integer))).

### `api.customers.get(…)`

`GET /{source_id}/customers/{oid}` · [docs](<https://developers.baremetrics.com/reference/show-customer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `source_id` | path | a string | yes | The source the object belongs to: an id from sources.list. |
| `oid` | path | a string | yes |  |

Returns an object with `customer` (an object with `oid` (a string), `source_id?` (a string), `name?` (a string), `email?` (a string), `notes?` (a string), `created?` (an integer), `is_active?` (a boolean), `current_mrr?` (an integer)).

### `api.customers.create(…)`

`POST /{source_id}/customers` · [docs](<https://developers.baremetrics.com/reference/create-customer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `source_id` | path | a string | yes | The source the object belongs to: an id from sources.list. |
| `oid` | body | a string | yes | Your unique id for the customer. |
| `name` | body | a string | no |  |
| `email` | body | a string | no | Baremetrics uses it to look up extra profile information. |
| `notes` | body | a string | no |  |

Returns an object with `customer` (an object with `oid` (a string), `source_id?` (a string), `name?` (a string), `email?` (a string), `notes?` (a string), `created?` (an integer), `is_active?` (a boolean), `current_mrr?` (an integer)).

### `api.subscriptions.list(…)`

`GET /{source_id}/subscriptions` · [docs](<https://developers.baremetrics.com/reference/list-subscriptions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `source_id` | path | a string | yes | The source the object belongs to: an id from sources.list. |
| `customer_oid` | query | a string | no |  |
| `per_page` | query | an integer | no | 30 by default, 200 at most. |
| `page` | query | an integer | no | The page to answer (no page says whether they count from 0 or 1). |

Returns an object with `subscriptions` (a list, each an object with `oid` (a string), `source_id?` (a string), `customer?` (an object with `oid?` (a string), `email?` (a string)), `plan?` (an object with `oid?` (a string), `name?` (a string)), `active?` (a boolean), `started_at?` (an integer), `canceled_at?` (an integer), `quantity?` (an integer)), `meta?` (an object with `pagination?` (an object with `has_more?` (a boolean), `page?` (an integer), `per_page?` (an integer))).

### `api.subscriptions.get(…)`

`GET /{source_id}/subscriptions/{oid}` · [docs](<https://developers.baremetrics.com/reference/show-subscription>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `source_id` | path | a string | yes | The source the object belongs to: an id from sources.list. |
| `oid` | path | a string | yes |  |

Returns an object with `subscription` (an object with `oid` (a string), `source_id?` (a string), `customer?` (an object with `oid?` (a string), `email?` (a string)), `plan?` (an object with `oid?` (a string), `name?` (a string)), `active?` (a boolean), `started_at?` (an integer), `canceled_at?` (an integer), `quantity?` (an integer)).

### `api.plans.list(…)`

`GET /{source_id}/plans` · [docs](<https://developers.baremetrics.com/reference/list-plans>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `source_id` | path | a string | yes | The source the object belongs to: an id from sources.list. |
| `per_page` | query | an integer | no | 30 by default, 200 at most. |
| `page` | query | an integer | no | The page to answer (no page says whether they count from 0 or 1). |

Returns an object with `plans` (a list, each an object with `oid` (a string), `source_id?` (a string), `name?` (a string), `interval?` (a string), `interval_count?` (an integer), `active?` (a boolean)), `meta?` (an object with `pagination?` (an object with `has_more?` (a boolean), `page?` (an integer), `per_page?` (an integer))).

### `api.charges.list(…)`

`GET /{source_id}/charges` · [docs](<https://developers.baremetrics.com/reference/list-charges>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `source_id` | path | a string | yes | The source the object belongs to: an id from sources.list. |
| `customer_oid` | query | a string | no |  |
| `subscription_oid` | query | a string | no |  |
| `per_page` | query | an integer | no | 30 by default, 200 at most. |
| `page` | query | an integer | no | The page to answer (no page says whether they count from 0 or 1). |

Returns an object with `charges` (a list, each an object with `oid` (a string), `source_id?` (a string), `status?` (a string), `created?` (an integer), `amount?` (an integer), `currency?` (a string), `customer?` (an object with `oid?` (a string), `email?` (a string))), `meta?` (an object with `pagination?` (an object with `has_more?` (a boolean), `page?` (an integer), `per_page?` (an integer))).

### `api.charges.get(…)`

`GET /{source_id}/charges/{oid}` · [docs](<https://developers.baremetrics.com/reference/show-charge>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `source_id` | path | a string | yes | The source the object belongs to: an id from sources.list. |
| `oid` | path | a string | yes |  |

Returns an object with `charge` (an object with `oid` (a string), `source_id?` (a string), `status?` (a string), `created?` (an integer), `amount?` (an integer), `currency?` (a string), `customer?` (an object with `oid?` (a string), `email?` (a string))).

### `api.refunds.list(…)`

`GET /{source_id}/refunds` · [docs](<https://developers.baremetrics.com/reference/list-refunds>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `source_id` | path | a string | yes | The source the object belongs to: an id from sources.list. |
| `per_page` | query | an integer | no | 30 by default, 200 at most. |
| `page` | query | an integer | no | The page to answer (no page says whether they count from 0 or 1). |

Returns an object with `refunds` (a list, each an object with `oid` (a string), `source_id?` (a string), `charge_oid?` (a string), `created?` (an integer), `amount?` (an integer), `customer?` (an object with `oid?` (a string), `email?` (a string))), `meta?` (an object with `pagination?` (an object with `has_more?` (a boolean), `page?` (an integer), `per_page?` (an integer))).

### `api.refunds.get(…)`

`GET /{source_id}/refunds/{oid}` · [docs](<https://developers.baremetrics.com/reference/show-refund>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `source_id` | path | a string | yes | The source the object belongs to: an id from sources.list. |
| `oid` | path | a string | yes |  |

Returns an object with `oid` (a string), `source_id?` (a string), `charge_oid?` (a string), `created?` (an integer), `amount?` (an integer), `customer?` (an object with `oid?` (a string), `email?` (a string)).
