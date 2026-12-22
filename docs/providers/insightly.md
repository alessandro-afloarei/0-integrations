# Insightly

Generated from [`src/catalogue/insightly.ts`](../../src/catalogue/insightly.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://support.insight.ly/hc/en-us/articles/204061444-Working-with-the-Insightly-Web-API>
- Import: `import { insightly } from '0-integrations/catalogue/insightly'`
- Categories: crm
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.{pod}.insightly.com/v3.1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{apiKey}` and an empty password; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `pod` | Pod | the user | The pod in your API URL, shown under your API key in User Settings: na1 in https://api.na1.insightly.com/v3.1/. |
| `apiKey` | API key | the user, secret | Your API key, under User Settings: the API acts with your permissions in Insightly. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.contacts.list(…)`

`GET /Contacts` · [docs](<https://api.insightly.com/v3.1/swagger/docs/v3.1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `top` | query | `integer` | no | Records a page: 100 by default, at most 500. |

Yields `{ CONTACT_ID: integer; FIRST_NAME: string; LAST_NAME?: string; EMAIL_ADDRESS?: string; ORGANISATION_ID?: integer; OWNER_USER_ID?: integer; DATE_CREATED_UTC?: string; DATE_UPDATED_UTC?: string }`.

Paged (`offset`), read with `for await`.

### `api.contacts.search(…)`

`GET /Contacts/Search` · [docs](<https://api.insightly.com/v3.1/swagger/docs/v3.1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `field_name` | query | `string` | no | A field name; sent with field\_value. |
| `field_value` | query | `string` | no | The value field\_name must have; sent with field\_name. |
| `top` | query | `integer` | no | Records a page: 100 by default, at most 500. |

Yields `{ CONTACT_ID: integer; FIRST_NAME: string; LAST_NAME?: string; EMAIL_ADDRESS?: string; ORGANISATION_ID?: integer; OWNER_USER_ID?: integer; DATE_CREATED_UTC?: string; DATE_UPDATED_UTC?: string }`.

Paged (`offset`), read with `for await`.

### `api.contacts.get(…)`

`GET /Contacts/{id}` · [docs](<https://api.insightly.com/v3.1/swagger/docs/v3.1>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `integer` | yes |

Returns `{ CONTACT_ID: integer; FIRST_NAME: string; LAST_NAME?: string; EMAIL_ADDRESS?: string; ORGANISATION_ID?: integer; OWNER_USER_ID?: integer; DATE_CREATED_UTC?: string; DATE_UPDATED_UTC?: string }` (or `null` on 404).

### `api.contacts.create(…)`

`POST /Contacts` · [docs](<https://api.insightly.com/v3.1/swagger/docs/v3.1>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `FIRST_NAME` | body | `string` | yes |
| `LAST_NAME` | body | `string` | no |
| `EMAIL_ADDRESS` | body | `string` | no |
| `TITLE` | body | `string` | no |
| `ORGANISATION_ID` | body | `integer` | no |
| `OWNER_USER_ID` | body | `integer` | no |

Returns `{ CONTACT_ID: integer; FIRST_NAME: string; LAST_NAME?: string; EMAIL_ADDRESS?: string; ORGANISATION_ID?: integer; OWNER_USER_ID?: integer; DATE_CREATED_UTC?: string; DATE_UPDATED_UTC?: string }`.

### `api.contacts.update(…)`

`PUT /Contacts` · [docs](<https://api.insightly.com/v3.1/swagger/docs/v3.1>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `CONTACT_ID` | body | `integer` | yes |
| `FIRST_NAME` | body | `string` | no |
| `LAST_NAME` | body | `string` | no |
| `EMAIL_ADDRESS` | body | `string` | no |
| `TITLE` | body | `string` | no |
| `ORGANISATION_ID` | body | `integer` | no |
| `OWNER_USER_ID` | body | `integer` | no |

Returns `{ CONTACT_ID: integer; FIRST_NAME: string; LAST_NAME?: string; EMAIL_ADDRESS?: string; ORGANISATION_ID?: integer; OWNER_USER_ID?: integer; DATE_CREATED_UTC?: string; DATE_UPDATED_UTC?: string }`.

### `api.organisations.list(…)`

`GET /Organisations` · [docs](<https://api.insightly.com/v3.1/swagger/docs/v3.1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `top` | query | `integer` | no | Records a page: 100 by default, at most 500. |

Yields `{ ORGANISATION_ID: integer; ORGANISATION_NAME: string; WEBSITE?: string; OWNER_USER_ID?: integer; DATE_CREATED_UTC?: string; DATE_UPDATED_UTC?: string }`.

Paged (`offset`), read with `for await`.

### `api.opportunities.list(…)`

`GET /Opportunities` · [docs](<https://api.insightly.com/v3.1/swagger/docs/v3.1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `top` | query | `integer` | no | Records a page: 100 by default, at most 500. |

Yields `{ OPPORTUNITY_ID: integer; OPPORTUNITY_NAME: string; OPPORTUNITY_STATE?: string; ORGANISATION_ID?: integer; PIPELINE_ID?: integer; STAGE_ID?: integer; OWNER_USER_ID?: integer; DATE_CREATED_UTC?: string }`.

Paged (`offset`), read with `for await`.
