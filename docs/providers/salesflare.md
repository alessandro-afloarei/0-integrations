# Salesflare

Generated from [`src/catalogue/salesflare.ts`](../../src/catalogue/salesflare.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `salesflare`, imported from `0-integrations/catalogue/salesflare`
- Categories: crm
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://api.salesflare.com/docs
- Base URL: `https://api.salesflare.com`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | Create it under Settings, then API keys. |

```ts
import { salesflare } from '0-integrations/catalogue/salesflare';

// In integrations({ ... }):
entries: [salesflare],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/salesflare.
const api = await app.open(salesflare, connectionId, owner);
const answer = await api?.contacts.list();
```

## Operations

A key ending in `?` may be missing or null.

### `contacts.list`

`GET /contacts` · [docs](https://api.salesflare.com/docs#operation/getContacts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no |  |
| `limit` | query | a number | no | At least 1. |
| `offset` | query | a number | no |  |

Returns the answer as the provider sends it: the entry declares no shape.

### `contacts.get`

`GET /contacts/{contact_id}` · [docs](https://api.salesflare.com/docs#operation/getContactsContact_id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contact_id` | path | a number | yes |  |

Returns the answer as the provider sends it: the entry declares no shape.

### `contacts.create`

`POST /contacts` · [docs](https://api.salesflare.com/docs#operation/postContacts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | a string | no |  |
| `firstname` | body | a string | no |  |
| `lastname` | body | a string | no |  |
| `name` | body | a string | no |  |
| `owner` | body | a number | no |  |
| `account` | body | a number, or null | no | The account to link; null unlinks it. |

Returns the answer as the provider sends it: the entry declares no shape.

### `contacts.update`

`PUT /contacts/{contact_id}` · [docs](https://api.salesflare.com/docs#operation/putContactsContact_id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contact_id` | path | a number | yes |  |
| `email` | body | a string | no |  |
| `firstname` | body | a string | no |  |
| `lastname` | body | a string | no |  |
| `name` | body | a string | no |  |
| `owner` | body | a number | no |  |
| `account` | body | a number, or null | no | The account to link; null unlinks it. |

Returns the answer as the provider sends it: the entry declares no shape.

### `accounts.list`

`GET /accounts` · [docs](https://api.salesflare.com/docs#operation/getAccounts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | a number | no | At least 1. |
| `offset` | query | a number | no |  |

Returns the answer as the provider sends it: the entry declares no shape.

### `opportunities.list`

`GET /opportunities` · [docs](https://api.salesflare.com/docs#operation/getOpportunities)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | a number | no | At least 1. |
| `offset` | query | a number | no |  |

Returns the answer as the provider sends it: the entry declares no shape.
