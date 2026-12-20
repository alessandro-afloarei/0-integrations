# Salesflare

Generated from [`src/catalogue/salesflare.ts`](../../src/catalogue/salesflare.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://api.salesflare.com/docs>
- Import: `import { salesflare } from '0-integrations/catalogue/salesflare'`
- Categories: crm
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.salesflare.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | Create it under Settings, then API keys. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://api.salesflare.com/docs#operation/getContacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | `string` | no |  |
| `limit` | query | `number` | no | At least 1. |
| `offset` | query | `number` | no |  |

Returns provider response as-is (or `null` when empty).

### `api.contacts.get(…)`

`GET /contacts/{contact_id}` · [docs](<https://api.salesflare.com/docs#operation/getContactsContact_id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `contact_id` | path | `number` | yes |

Returns provider response as-is (or `null` when empty).

### `api.contacts.create(…)`

`POST /contacts` · [docs](<https://api.salesflare.com/docs#operation/postContacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | `string` | no |  |
| `firstname` | body | `string` | no |  |
| `lastname` | body | `string` | no |  |
| `name` | body | `string` | no |  |
| `owner` | body | `number` | no |  |
| `account` | body | `number` or `null` | no | The account to link; null unlinks it. |

Returns provider response as-is (or `null` when empty).

### `api.contacts.update(…)`

`PUT /contacts/{contact_id}` · [docs](<https://api.salesflare.com/docs#operation/putContactsContact_id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contact_id` | path | `number` | yes |  |
| `email` | body | `string` | no |  |
| `firstname` | body | `string` | no |  |
| `lastname` | body | `string` | no |  |
| `name` | body | `string` | no |  |
| `owner` | body | `number` | no |  |
| `account` | body | `number` or `null` | no | The account to link; null unlinks it. |

Returns provider response as-is (or `null` when empty).

### `api.accounts.list(…)`

`GET /accounts` · [docs](<https://api.salesflare.com/docs#operation/getAccounts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `number` | no | At least 1. |
| `offset` | query | `number` | no |  |

Returns provider response as-is (or `null` when empty).

### `api.opportunities.list(…)`

`GET /opportunities` · [docs](<https://api.salesflare.com/docs#operation/getOpportunities>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `number` | no | At least 1. |
| `offset` | query | `number` | no |  |

Returns provider response as-is (or `null` when empty).
