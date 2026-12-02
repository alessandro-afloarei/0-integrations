# Givebutter

Generated from [`src/catalogue/givebutter.ts`](../../src/catalogue/givebutter.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `givebutter`, imported from `0-integrations/catalogue/givebutter`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.givebutter.com/api-reference/authentication
- Base URL: `https://api.givebutter.com/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | Under Settings, then Integrations, then API Keys; it is shown once. Sign-in reads your campaigns with it. |

```ts
import { givebutter } from '0-integrations/catalogue/givebutter';

// In integrations({ ... }):
entries: [givebutter],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/givebutter.
const api = await app.open(givebutter, connectionId, owner);
const answer = await api?.contacts.list();
```

## Operations

A key ending in `?` may be missing or null.

### `contacts.list`

`GET /contacts` · [docs](https://docs.givebutter.com/api-reference/contacts/list-all-contacts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no |  |
| `type` | query | a string, one of `individual`, `company` | no |  |
| `per_page` | query | an integer | no | 20 by default; more than 100 is an error. |

Returns an object with `data` (a list, each an object with `id` (any JSON value), `type?` (a string), `first_name?` (a string), `last_name?` (a string), `company_name?` (a string), `primary_email?` (a string), `primary_phone?` (a string), `created_at?` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `contacts.get`

`GET /contacts/{contact}` · [docs](https://docs.givebutter.com/api-reference/contacts/get-a-contact)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contact` | path | an integer | yes |  |

Returns an object with `id` (any JSON value), `type?` (a string), `first_name?` (a string), `last_name?` (a string), `company_name?` (a string), `primary_email?` (a string), `primary_phone?` (a string), `created_at?` (a string).

### `contacts.create`

`POST /contacts` · [docs](https://docs.givebutter.com/api-reference/contacts/create-a-contact)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `first_name` | body | a string | no | At most 255 characters. |
| `last_name` | body | a string | no | At most 255 characters. |
| `company_name` | body | a string | no | At most 255 characters. |
| `primary_email` | body | a string | no |  |
| `primary_phone` | body | a string | no |  |
| `type` | body | a string, one of `individual`, `company` | no |  |
| `address_1` | body | a string | no | At most 255 characters. |
| `address_2` | body | a string | no | At most 255 characters. |
| `city` | body | a string | no | At most 255 characters. |
| `state` | body | a string | no | At most 255 characters. |
| `zipcode` | body | a string | no | At most 255 characters. |
| `country` | body | a string | no |  |

Returns an object with `id` (any JSON value), `type?` (a string), `first_name?` (a string), `last_name?` (a string), `company_name?` (a string), `primary_email?` (a string), `primary_phone?` (a string), `created_at?` (a string).

### `transactions.list`

`GET /transactions` · [docs](https://docs.givebutter.com/api-reference/transactions/list-all-transactions)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `transactedAfter` | query | a string | no | An ISO 8601 date and time. |
| `transactedBefore` | query | a string | no | An ISO 8601 date and time. |
| `per_page` | query | an integer | no | 20 by default; more than 100 is an error. |

Returns an object with `data` (a list, each an object with `id` (a string), `contact_id?` (a string), `campaign_id?` (a string), `status?` (a string), `amount?` (a number), `currency?` (a string), `transacted_at?` (a string), `created_at?` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `transactions.get`

`GET /transactions/{transaction}` · [docs](https://docs.givebutter.com/api-reference/transactions/get-a-transaction)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `transaction` | path | a string | yes |  |

Returns an object with `id` (a string), `contact_id?` (a string), `campaign_id?` (a string), `status?` (a string), `amount?` (a number), `currency?` (a string), `transacted_at?` (a string), `created_at?` (a string).

### `plans.list`

`GET /plans` · [docs](https://docs.givebutter.com/api-reference/recurring-plans/list-all-recurring-plans)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 20 by default; more than 100 is an error. |

Returns an object with `data` (a list, each an object with `id` (a string), `contact_id?` (a string), `frequency?` (a string), `status?` (a string), `amount?` (a string), `start_at?` (a string), `next_bill_date?` (a string), `created_at?` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `plans.get`

`GET /plans/{plan}` · [docs](https://docs.givebutter.com/api-reference/recurring-plans/get-a-recurring-plan)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `plan` | path | a string | yes |  |

Returns an object with `id` (a string), `contact_id?` (a string), `frequency?` (a string), `status?` (a string), `amount?` (a string), `start_at?` (a string), `next_bill_date?` (a string), `created_at?` (a string).

### `payouts.list`

`GET /payouts` · [docs](https://docs.givebutter.com/api-reference/payouts/list-all-payouts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 20 by default; more than 100 is an error. |

Returns an object with `data` (a list, each an object with `id` (a string), `campaign_id?` (a string), `status?` (a string), `amount?` (a number), `payout?` (a number), `currency?` (a string), `paid_at?` (a string), `created_at?` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `payouts.get`

`GET /payouts/{payout}` · [docs](https://docs.givebutter.com/api-reference/payouts/get-a-payout)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `payout` | path | a string | yes |  |

Returns an object with `id` (a string), `campaign_id?` (a string), `status?` (a string), `amount?` (a number), `payout?` (a number), `currency?` (a string), `paid_at?` (a string), `created_at?` (a string).
