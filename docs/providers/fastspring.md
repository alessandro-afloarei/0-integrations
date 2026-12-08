# FastSpring

Generated from [`src/catalogue/fastspring.ts`](../../src/catalogue/fastspring.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.fastspring.com/reference/api-overview>
- Id: `fastspring`, imported from `0-integrations/catalogue/fastspring`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.fastspring.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call by HTTP Basic, user `{username}` and password `{password}`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `username` | API username | the person |  |  |  |
| `password` | API password | the person, secret |  |  | From Developer Tools, APIs, API Credentials, where Create generates a username and password; the password is shown once. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.accounts.list(…)`

`GET /accounts` · [docs](<https://developer.fastspring.com/reference/list-all-accounts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no | Only accounts with this email address. |
| `limit` | query | an integer | no | 50 by default. |
| `page` | query | an integer | no | Which page of results. |

Returns an object with `page?` (an integer), `nextPage?` (an integer), `total?` (an integer), `accounts` (a list, each a string).

### `api.accounts.get(…)`

`GET /accounts/{account_id}` · [docs](<https://developer.fastspring.com/reference/retrieve-an-account>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_id` | path | a string | yes |  |

Returns an object with `id` (a string), `contact?` (an object with `first?` (a string), `last?` (a string), `email?` (a string), `company?` (a string), `phone?` (a string)), `country?` (a string), `language?` (a string), `url?` (a string).

### `api.accounts.create(…)`

`POST /accounts` · [docs](<https://developer.fastspring.com/reference/create-an-account>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contact` | body | an object with `first` (a string), `last` (a string), `email` (a string), `company?` (a string), `phone?` (a string) | no |  |
| `country` | body | a string | no | Two letters (ISO 3166-1 alpha-2); FastSpring recommends it. |
| `language` | body | a string | no | Two letters (ISO 639). |

Returns an object with `id` (a string), `account?` (a string), `result?` (a string).

### `api.accounts.update(…)`

`POST /accounts/{account_id}` · [docs](<https://developer.fastspring.com/reference/update-an-account>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_id` | path | a string | yes |  |
| `contact` | body | an object with `email` (a string), `first?` (a string), `last?` (a string), `company?` (a string), `phone?` (a string) | no | Its email is required whenever the contact is sent. |
| `address` | body | an object with `line1?` (a string), `line2?` (a string), `city?` (a string), `region?` (a string), `country?` (a string), `postalCode?` (a string) | no |  |
| `country` | body | a string | no |  |
| `language` | body | a string | no |  |

Returns an object with `id` (a string), `account?` (a string), `result?` (a string).

### `api.orders.list(…)`

`GET /orders` · [docs](<https://developer.fastspring.com/reference/list-all-orders>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `scope` | query | a string, one of `all`, `live`, `test` | no |  |
| `limit` | query | an integer | no | 50 by default. |

Yields each record: a string.

Paged (`page`), read with `for await`.

### `api.orders.get(…)`

`GET /orders/{order_id}` · [docs](<https://developer.fastspring.com/reference/retrieve-an-order>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `order_id` | path | a string | yes |  |

Returns an object with `id` (a string), `reference?` (a string), `completed?` (a boolean), `live?` (a boolean), `account?` (a string), `currency?` (a string), `total?` (a number), `changedInSeconds?` (an integer).

### `api.subscriptions.list(…)`

`GET /subscriptions` · [docs](<https://developer.fastspring.com/reference/list-all-subscriptions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `accountId` | query | a string | no |  |
| `limit` | query | an integer | no | 50 by default. |

Yields each record: an object with `id` (a string), `state?` (a string), `active?` (a boolean), `account?` (a string), `product?` (a string), `currency?` (a string), `autoRenew?` (a boolean), `changedInSeconds?` (an integer).

Paged (`page`), read with `for await`.

### `api.subscriptions.get(…)`

`GET /subscriptions/{subscription_id}` · [docs](<https://developer.fastspring.com/reference/retrieve-a-subscription>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `subscription_id` | path | a string | yes |  |

Returns an object with `id` (a string), `state?` (a string), `active?` (a boolean), `account?` (a string), `product?` (a string), `currency?` (a string), `autoRenew?` (a boolean), `changedInSeconds?` (an integer).

### `api.products.list(…)`

`GET /products` · [docs](<https://developer.fastspring.com/reference/list-all-product-paths>)

Returns an object with `page?` (an integer), `nextPage?` (an integer), `total?` (an integer), `products` (a list, each a string).

### `api.invoices.get(…)`

`GET /invoices/{invoiceId}` · [docs](<https://developer.fastspring.com/reference/getinvoicebyid>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `invoiceId` | path | a string | yes |  |

Returns an object with `id` (a string), `status?` (a string), `orderReference?` (a string), `companyName?` (a string), `currency?` (a string), `totalOrderValue?` (a number), `createdOn?` (a string), `dueDate?` (a string).

## Webhook

HMAC-SHA256 of the raw body, base64, in the `x-fs-signature` header.
Each delivery is deduped on the body's `id`, each event of `events` on its own; an event without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/fastspring`.
