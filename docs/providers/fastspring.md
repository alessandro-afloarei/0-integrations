# FastSpring

Generated from [`src/catalogue/fastspring.ts`](../../src/catalogue/fastspring.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `fastspring`, imported from `0-integrations/catalogue/fastspring`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.fastspring.com/reference/api-overview
- Base URL: `https://api.fastspring.com`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `username` | API username | the person |  |  |  |
| `password` | API password | the person, secret |  |  | From Developer Tools, APIs, API Credentials, where Create generates a username and password; the password is shown once. |

```ts
import { fastspring } from '0-integrations/catalogue/fastspring';

// In integrations({ ... }):
entries: [fastspring],

// The person's form posts { secret: { password }, values: { username } } to https://app.example.com/api/integrations/connect/fastspring.
const api = await app.open(fastspring, connectionId, owner);
const answer = await api?.accounts.list();
```

## Operations

A key ending in `?` may be missing or null.

### `accounts.list`

`GET /accounts` · [docs](https://developer.fastspring.com/reference/list-all-accounts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no | Only accounts with this email address. |
| `limit` | query | an integer | no | 50 by default. |
| `page` | query | an integer | no | Which page of results. |

Returns an object with `page?` (an integer), `nextPage?` (an integer), `total?` (an integer), `accounts` (a list, each a string).

### `accounts.get`

`GET /accounts/{account_id}` · [docs](https://developer.fastspring.com/reference/retrieve-an-account)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_id` | path | a string | yes |  |

Returns an object with `id` (a string), `contact?` (an object with `first?` (a string), `last?` (a string), `email?` (a string), `company?` (a string), `phone?` (a string)), `country?` (a string), `language?` (a string), `url?` (a string).

### `accounts.create`

`POST /accounts` · [docs](https://developer.fastspring.com/reference/create-an-account)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contact` | body | an object with `first` (a string), `last` (a string), `email` (a string), `company?` (a string), `phone?` (a string) | no |  |
| `country` | body | a string | no | Two letters (ISO 3166-1 alpha-2); FastSpring recommends it. |
| `language` | body | a string | no | Two letters (ISO 639). |

Returns an object with `id` (a string), `account?` (a string), `result?` (a string).

### `accounts.update`

`POST /accounts/{account_id}` · [docs](https://developer.fastspring.com/reference/update-an-account)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_id` | path | a string | yes |  |
| `contact` | body | an object with `email` (a string), `first?` (a string), `last?` (a string), `company?` (a string), `phone?` (a string) | no | Its email is required whenever the contact is sent. |
| `address` | body | an object with `line1?` (a string), `line2?` (a string), `city?` (a string), `region?` (a string), `country?` (a string), `postalCode?` (a string) | no |  |
| `country` | body | a string | no |  |
| `language` | body | a string | no |  |

Returns an object with `id` (a string), `account?` (a string), `result?` (a string).

### `orders.list`

`GET /orders` · [docs](https://developer.fastspring.com/reference/list-all-orders)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `scope` | query | a string, one of `all`, `live`, `test` | no |  |
| `limit` | query | an integer | no | 50 by default. |

Returns an object with `orders` (a list, each a string).

Paged (`page`): a walk reads the records at `orders`.

### `orders.get`

`GET /orders/{order_id}` · [docs](https://developer.fastspring.com/reference/retrieve-an-order)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `order_id` | path | a string | yes |  |

Returns an object with `id` (a string), `reference?` (a string), `completed?` (a boolean), `live?` (a boolean), `account?` (a string), `currency?` (a string), `total?` (a number), `changedInSeconds?` (an integer).

### `subscriptions.list`

`GET /subscriptions` · [docs](https://developer.fastspring.com/reference/list-all-subscriptions)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `accountId` | query | a string | no |  |
| `limit` | query | an integer | no | 50 by default. |

Returns an object with `subscriptions` (a list, each an object with `id` (a string), `state?` (a string), `active?` (a boolean), `account?` (a string), `product?` (a string), `currency?` (a string), `autoRenew?` (a boolean), `changedInSeconds?` (an integer)).

Paged (`page`): a walk reads the records at `subscriptions`.

### `subscriptions.get`

`GET /subscriptions/{subscription_id}` · [docs](https://developer.fastspring.com/reference/retrieve-a-subscription)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `subscription_id` | path | a string | yes |  |

Returns an object with `id` (a string), `state?` (a string), `active?` (a boolean), `account?` (a string), `product?` (a string), `currency?` (a string), `autoRenew?` (a boolean), `changedInSeconds?` (an integer).

### `products.list`

`GET /products` · [docs](https://developer.fastspring.com/reference/list-all-product-paths)

Returns an object with `page?` (an integer), `nextPage?` (an integer), `total?` (an integer), `products` (a list, each a string).

### `invoices.get`

`GET /invoices/{invoiceId}` · [docs](https://developer.fastspring.com/reference/getinvoicebyid)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `invoiceId` | path | a string | yes |  |

Returns an object with `id` (a string), `status?` (a string), `orderReference?` (a string), `companyName?` (a string), `currency?` (a string), `totalOrderValue?` (a number), `createdOn?` (a string), `dueDate?` (a string).

## Webhook

HMAC-SHA256 of the raw body, base64, in the `x-fs-signature` header.
Each delivery is deduped on `id`, each event of `events` on its own.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/fastspring` once `webhooks: { secrets: { fastspring: secret } }` holds the secret.
