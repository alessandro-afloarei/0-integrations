# TaxJar

Generated from [`src/catalogue/taxjar.ts`](../../src/catalogue/taxjar.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.taxjar.com/integrations/authentication/>
- Id: `taxjar`, imported from `0-integrations/catalogue/taxjar`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}/v2`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Environment | the person | `api.taxjar.com` | `api.taxjar.com`, `api.sandbox.taxjar.com` | Live, or the sandbox for testing with a sandbox API token. |
| `apiToken` | API token | the person, secret |  |  | From TaxJar under Account, API Access; the API needs a TaxJar account with a paid subscription. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.customers.list(…)`

`GET /customers` · [docs](<https://developers.taxjar.com/api/reference/#get-list-customers>)

Returns an object with `customers` (a list, each a string).

### `api.customers.get(…)`

`GET /customers/{customer_id}` · [docs](<https://developers.taxjar.com/api/reference/#get-show-a-customer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | path | a string | yes |  |

Returns an object with `customer` (an object with `customer_id` (a string), `exemption_type?` (a string), `name?` (a string), `country?` (a string), `state?` (a string), `zip?` (a string), `city?` (a string), `street?` (a string)), or `null` when it is not found.

### `api.customers.create(…)`

`POST /customers` · [docs](<https://developers.taxjar.com/api/reference/#post-create-a-customer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | body | a string | yes |  |
| `exemption_type` | body | a string, one of `wholesale`, `government`, `other`, `non_exempt` | yes |  |
| `name` | body | a string | yes |  |
| `exempt_regions` | body | a list, each an object with `country` (a string), `state` (a string) | no | Where the customer is exempt: two-letter ISO country and state codes. |
| `country` | body | a string | no |  |
| `state` | body | a string | no |  |
| `zip` | body | a string | no |  |
| `city` | body | a string | no |  |
| `street` | body | a string | no |  |

Returns an object with `customer` (an object with `customer_id` (a string), `exemption_type?` (a string), `name?` (a string), `country?` (a string), `state?` (a string), `zip?` (a string), `city?` (a string), `street?` (a string)).

### `api.orders.list(…)`

`GET /transactions/orders` · [docs](<https://developers.taxjar.com/api/reference/#get-list-order-transactions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `transaction_date` | query | a string | no | Only those recorded on this date (or use the range). |
| `from_transaction_date` | query | a string | no |  |
| `to_transaction_date` | query | a string | no |  |
| `provider` | query | a string | no | Where they were recorded; api by default. |

Returns an object with `orders` (a list, each a string).

### `api.orders.get(…)`

`GET /transactions/orders/{transaction_id}` · [docs](<https://developers.taxjar.com/api/reference/#get-show-an-order-transaction>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `transaction_id` | path | a string | yes |  |
| `provider` | query | a string | no | Where it was recorded; api by default. |

Returns an object with `order` (an object with `transaction_id` (a string), `transaction_date?` (a string), `provider?` (a string), `exemption_type?` (a string), `to_country?` (a string), `to_state?` (a string), `amount?` (any JSON value), `sales_tax?` (any JSON value)), or `null` when it is not found.

### `api.refunds.list(…)`

`GET /transactions/refunds` · [docs](<https://developers.taxjar.com/api/reference/#get-list-refund-transactions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `transaction_date` | query | a string | no | Only those recorded on this date (or use the range). |
| `from_transaction_date` | query | a string | no |  |
| `to_transaction_date` | query | a string | no |  |
| `provider` | query | a string | no | Where they were recorded; api by default. |

Returns an object with `refunds` (a list, each a string).

### `api.refunds.get(…)`

`GET /transactions/refunds/{transaction_id}` · [docs](<https://developers.taxjar.com/api/reference/#get-show-a-refund-transaction>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `transaction_id` | path | a string | yes |  |
| `provider` | query | a string | no | Where it was recorded; api by default. |

Returns an object with `refund` (an object with `transaction_id` (a string), `transaction_date?` (a string), `provider?` (a string), `exemption_type?` (a string), `to_country?` (a string), `to_state?` (a string), `amount?` (any JSON value), `sales_tax?` (any JSON value)), or `null` when it is not found.

### `api.taxCategories.list(…)`

`GET /categories` · [docs](<https://developers.taxjar.com/api/reference/#get-list-tax-categories>)

Returns an object with `categories` (a list, each an object with `product_tax_code` (a string), `name?` (a string), `description?` (a string)).
