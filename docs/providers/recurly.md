# Recurly

Generated from [`src/catalogue/recurly.ts`](../../src/catalogue/recurly.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `recurly`, imported from `0-integrations/catalogue/recurly`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://recurly.com/developers/api/v2021-02-25/
- Base URL: `https://{apiHost}`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | API host | the person | `v3.recurly.com` | `v3.recurly.com`, `v3.eu.recurly.com` | The API host of your site: v3.recurly.com, or v3.eu.recurly.com. |
| `apiKey` | Private API key | the person, secret |  |  | Your private API key, from Integrations, API Keys, in the Recurly admin. |

```ts
import { recurly } from '0-integrations/catalogue/recurly';

// In integrations({ ... }):
entries: [recurly],

// The person's form posts { secret: { apiKey }, values: { apiHost } } to https://app.example.com/api/integrations/connect/recurly.
const api = await app.open(recurly, connectionId, owner);
const answer = await api?.accounts.list();
```

## Operations

A key ending in `?` may be missing or null.

### `accounts.list`

`GET /accounts` · [docs](https://recurly.com/developers/api/v2021-02-25/#operation/list_accounts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 1 to 200, 20 by default. |
| `email` | query | a string | no | Only accounts with this exact email address. |

Returns an object with `data` (a list, each an object with `id` (a string), `code?` (a string), `state?` (a string), `email?` (a string), `first_name?` (a string), `last_name?` (a string), `company?` (a string), `created_at?` (a string)).

Paged (`nextUrl`): a walk reads the records at `data`.

### `accounts.get`

`GET /accounts/{account_id}` · [docs](https://recurly.com/developers/api/v2021-02-25/#operation/get_account)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_id` | path | a string | yes | The account id, or its code as code-<code>. |

Returns an object with `id` (a string), `code?` (a string), `state?` (a string), `email?` (a string), `first_name?` (a string), `last_name?` (a string), `company?` (a string), `created_at?` (a string).

### `accounts.create`

`POST /accounts` · [docs](https://recurly.com/developers/api/v2021-02-25/#operation/create_account)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `code` | body | a string | yes | Your own unique id for the account; it cannot change. |
| `email` | body | a string | no |  |
| `first_name` | body | a string | no |  |
| `last_name` | body | a string | no |  |
| `company` | body | a string | no |  |

Returns an object with `id` (a string), `code?` (a string), `state?` (a string), `email?` (a string), `first_name?` (a string), `last_name?` (a string), `company?` (a string), `created_at?` (a string).

### `invoices.list`

`GET /invoices` · [docs](https://recurly.com/developers/api/v2021-02-25/#operation/list_invoices)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 1 to 200, 20 by default. |

Returns an object with `data` (a list, each an object with `id` (a string), `number?` (a string), `state?` (a string), `type?` (a string), `account?` (an object with `id?` (a string), `code?` (a string)), `currency?` (a string), `total?` (a number), `created_at?` (a string)).

Paged (`nextUrl`): a walk reads the records at `data`.

### `invoices.get`

`GET /invoices/{invoice_id}` · [docs](https://recurly.com/developers/api/v2021-02-25/#operation/get_invoice)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `invoice_id` | path | a string | yes | The invoice id, or its number as number-<number>. |

Returns an object with `id` (a string), `number?` (a string), `state?` (a string), `type?` (a string), `account?` (an object with `id?` (a string), `code?` (a string)), `currency?` (a string), `total?` (a number), `created_at?` (a string), or null when it is not found.

### `transactions.list`

`GET /transactions` · [docs](https://recurly.com/developers/api/v2021-02-25/#operation/list_transactions)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 1 to 200, 20 by default. |

Returns an object with `data` (a list, each an object with `id` (a string), `type?` (a string), `status?` (a string), `account?` (an object with `id?` (a string), `code?` (a string)), `invoice?` (an object with `id?` (a string), `number?` (a string)), `currency?` (a string), `amount?` (a number), `created_at?` (a string)).

Paged (`nextUrl`): a walk reads the records at `data`.

### `transactions.get`

`GET /transactions/{transaction_id}` · [docs](https://recurly.com/developers/api/v2021-02-25/#operation/get_transaction)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `transaction_id` | path | a string | yes |  |

Returns an object with `id` (a string), `type?` (a string), `status?` (a string), `account?` (an object with `id?` (a string), `code?` (a string)), `invoice?` (an object with `id?` (a string), `number?` (a string)), `currency?` (a string), `amount?` (a number), `created_at?` (a string), or null when it is not found.

### `subscriptions.list`

`GET /subscriptions` · [docs](https://recurly.com/developers/api/v2021-02-25/#operation/list_subscriptions)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 1 to 200, 20 by default. |

Returns an object with `data` (a list, each an object with `id` (a string), `state?` (a string), `account?` (an object with `id?` (a string), `code?` (a string)), `plan?` (an object with `id?` (a string), `code?` (a string)), `currency?` (a string), `current_period_ends_at?` (a string), `created_at?` (a string)).

Paged (`nextUrl`): a walk reads the records at `data`.

### `subscriptions.get`

`GET /subscriptions/{subscription_id}` · [docs](https://recurly.com/developers/api/v2021-02-25/#operation/get_subscription)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `subscription_id` | path | a string | yes |  |

Returns an object with `id` (a string), `state?` (a string), `account?` (an object with `id?` (a string), `code?` (a string)), `plan?` (an object with `id?` (a string), `code?` (a string)), `currency?` (a string), `current_period_ends_at?` (a string), `created_at?` (a string), or null when it is not found.

### `plans.list`

`GET /plans` · [docs](https://recurly.com/developers/api/v2021-02-25/#operation/list_plans)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 1 to 200, 20 by default. |

Returns an object with `data` (a list, each an object with `id` (a string), `code` (a string), `name` (a string), `state?` (a string), `interval_unit?` (a string), `interval_length?` (an integer), `created_at?` (a string)).

Paged (`nextUrl`): a walk reads the records at `data`.

## Webhook

HTTP Basic: `authorization` holds the secret, `user:password`.
Each delivery is deduped on the `recurly-notification-id` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/recurly` once `webhooks: { secrets: { recurly: secret } }` holds the secret.
