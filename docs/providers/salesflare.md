# Salesflare

Generated from [`src/catalogue/salesflare.ts`](../../src/catalogue/salesflare.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://api.salesflare.com/docs>
- Id: `salesflare`, imported from `0-integrations/catalogue/salesflare`
- Categories: crm
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.salesflare.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | Create it under Settings, then API keys. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://api.salesflare.com/docs#operation/getContacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no |  |
| `limit` | query | a number | no | At least 1. |
| `offset` | query | a number | no |  |

Returns the answer as the provider sends it, or `null` when it is empty.

### `api.contacts.get(…)`

`GET /contacts/{contact_id}` · [docs](<https://api.salesflare.com/docs#operation/getContactsContact_id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contact_id` | path | a number | yes |  |

Returns the answer as the provider sends it, or `null` when it is empty.

### `api.contacts.create(…)`

`POST /contacts` · [docs](<https://api.salesflare.com/docs#operation/postContacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | a string | no |  |
| `firstname` | body | a string | no |  |
| `lastname` | body | a string | no |  |
| `name` | body | a string | no |  |
| `owner` | body | a number | no |  |
| `account` | body | a number, or null | no | The account to link; null unlinks it. |

Returns the answer as the provider sends it, or `null` when it is empty.

### `api.contacts.update(…)`

`PUT /contacts/{contact_id}` · [docs](<https://api.salesflare.com/docs#operation/putContactsContact_id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contact_id` | path | a number | yes |  |
| `email` | body | a string | no |  |
| `firstname` | body | a string | no |  |
| `lastname` | body | a string | no |  |
| `name` | body | a string | no |  |
| `owner` | body | a number | no |  |
| `account` | body | a number, or null | no | The account to link; null unlinks it. |

Returns the answer as the provider sends it, or `null` when it is empty.

### `api.accounts.list(…)`

`GET /accounts` · [docs](<https://api.salesflare.com/docs#operation/getAccounts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | a number | no | At least 1. |
| `offset` | query | a number | no |  |

Returns the answer as the provider sends it, or `null` when it is empty.

### `api.opportunities.list(…)`

`GET /opportunities` · [docs](<https://api.salesflare.com/docs#operation/getOpportunities>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | a number | no | At least 1. |
| `offset` | query | a number | no |  |

Returns the answer as the provider sends it, or `null` when it is empty.
