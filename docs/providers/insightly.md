# Insightly

Generated from [`src/catalogue/insightly.ts`](../../src/catalogue/insightly.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://support.insight.ly/hc/en-us/articles/204061444-Working-with-the-Insightly-Web-API>
- Id: `insightly`, imported from `0-integrations/catalogue/insightly`
- Categories: crm
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.{pod}.insightly.com/v3.1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call by HTTP Basic, user `{apiKey}` and an empty password: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `pod` | Pod | the person |  |  | The pod in your API URL, shown under your API key in User Settings: na1 in https://api.na1.insightly.com/v3.1/. |
| `apiKey` | API key | the person, secret |  |  | Your API key, under User Settings: the API acts with your permissions in Insightly. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.contacts.list(…)`

`GET /Contacts` · [docs](<https://api.insightly.com/v3.1/swagger/docs/v3.1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `top` | query | an integer | no | Records a page: 100 by default, at most 500. |

Yields each record: an object with `CONTACT_ID` (an integer), `FIRST_NAME` (a string), `LAST_NAME?` (a string), `EMAIL_ADDRESS?` (a string), `ORGANISATION_ID?` (an integer), `OWNER_USER_ID?` (an integer), `DATE_CREATED_UTC?` (a string), `DATE_UPDATED_UTC?` (a string).

Paged (`offset`), read with `for await`.

### `api.contacts.search(…)`

`GET /Contacts/Search` · [docs](<https://api.insightly.com/v3.1/swagger/docs/v3.1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `field_name` | query | a string | no | A field name; sent with field\_value. |
| `field_value` | query | a string | no | The value field\_name must have; sent with field\_name. |
| `top` | query | an integer | no | Records a page: 100 by default, at most 500. |

Yields each record: an object with `CONTACT_ID` (an integer), `FIRST_NAME` (a string), `LAST_NAME?` (a string), `EMAIL_ADDRESS?` (a string), `ORGANISATION_ID?` (an integer), `OWNER_USER_ID?` (an integer), `DATE_CREATED_UTC?` (a string), `DATE_UPDATED_UTC?` (a string).

Paged (`offset`), read with `for await`.

### `api.contacts.get(…)`

`GET /Contacts/{id}` · [docs](<https://api.insightly.com/v3.1/swagger/docs/v3.1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `CONTACT_ID` (an integer), `FIRST_NAME` (a string), `LAST_NAME?` (a string), `EMAIL_ADDRESS?` (a string), `ORGANISATION_ID?` (an integer), `OWNER_USER_ID?` (an integer), `DATE_CREATED_UTC?` (a string), `DATE_UPDATED_UTC?` (a string), or `null` when it is not found.

### `api.contacts.create(…)`

`POST /Contacts` · [docs](<https://api.insightly.com/v3.1/swagger/docs/v3.1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `FIRST_NAME` | body | a string | yes |  |
| `LAST_NAME` | body | a string | no |  |
| `EMAIL_ADDRESS` | body | a string | no |  |
| `TITLE` | body | a string | no |  |
| `ORGANISATION_ID` | body | an integer | no |  |
| `OWNER_USER_ID` | body | an integer | no |  |

Returns an object with `CONTACT_ID` (an integer), `FIRST_NAME` (a string), `LAST_NAME?` (a string), `EMAIL_ADDRESS?` (a string), `ORGANISATION_ID?` (an integer), `OWNER_USER_ID?` (an integer), `DATE_CREATED_UTC?` (a string), `DATE_UPDATED_UTC?` (a string).

### `api.contacts.update(…)`

`PUT /Contacts` · [docs](<https://api.insightly.com/v3.1/swagger/docs/v3.1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `CONTACT_ID` | body | an integer | yes |  |
| `FIRST_NAME` | body | a string | no |  |
| `LAST_NAME` | body | a string | no |  |
| `EMAIL_ADDRESS` | body | a string | no |  |
| `TITLE` | body | a string | no |  |
| `ORGANISATION_ID` | body | an integer | no |  |
| `OWNER_USER_ID` | body | an integer | no |  |

Returns an object with `CONTACT_ID` (an integer), `FIRST_NAME` (a string), `LAST_NAME?` (a string), `EMAIL_ADDRESS?` (a string), `ORGANISATION_ID?` (an integer), `OWNER_USER_ID?` (an integer), `DATE_CREATED_UTC?` (a string), `DATE_UPDATED_UTC?` (a string).

### `api.organisations.list(…)`

`GET /Organisations` · [docs](<https://api.insightly.com/v3.1/swagger/docs/v3.1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `top` | query | an integer | no | Records a page: 100 by default, at most 500. |

Yields each record: an object with `ORGANISATION_ID` (an integer), `ORGANISATION_NAME` (a string), `WEBSITE?` (a string), `OWNER_USER_ID?` (an integer), `DATE_CREATED_UTC?` (a string), `DATE_UPDATED_UTC?` (a string).

Paged (`offset`), read with `for await`.

### `api.opportunities.list(…)`

`GET /Opportunities` · [docs](<https://api.insightly.com/v3.1/swagger/docs/v3.1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `top` | query | an integer | no | Records a page: 100 by default, at most 500. |

Yields each record: an object with `OPPORTUNITY_ID` (an integer), `OPPORTUNITY_NAME` (a string), `OPPORTUNITY_STATE?` (a string), `ORGANISATION_ID?` (an integer), `PIPELINE_ID?` (an integer), `STAGE_ID?` (an integer), `OWNER_USER_ID?` (an integer), `DATE_CREATED_UTC?` (a string).

Paged (`offset`), read with `for await`.
