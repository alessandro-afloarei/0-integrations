# Agile CRM

Generated from [`src/catalogue/agilecrm.ts`](../../src/catalogue/agilecrm.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://github.com/agilecrm/rest-api#authentication->
- Id: `agilecrm`, imported from `0-integrations/catalogue/agilecrm`
- Categories: crm
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{domain}.agilecrm.com/dev`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call by HTTP Basic, user `{email}` and password `{apiKey}`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `domain` | Agile CRM domain | the person |  |  | The subdomain your account is on: acme in acme.agilecrm.com. |
| `email` | Agile CRM email | the person |  |  | The email address you sign in with. |
| `apiKey` | REST API key | the person, secret |  |  | Under Admin Settings, then API \& Analytics: the first key, the one for the REST client. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.contacts.list(…)`

`GET /api/contacts` · [docs](<https://github.com/agilecrm/rest-api#11-listing-contacts->)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_size` | query | an integer | no |  |

Yields each record: an object with `id` (any JSON value), `type?` (a string), `created_time?` (any JSON value), `updated_time?` (an integer), `tags?` (a list, each a string), `properties?` (a list, each an object with `type?` (a string), `name?` (a string), `subtype?` (a string), `value?` (a string)), `cursor?` (a string); an empty 204 ends the walk with no record.

Paged (`last`), read with `for await`.

### `api.contacts.search(…)`

`GET /api/search` · [docs](<https://github.com/agilecrm/rest-api#111-search-contactscompanies>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `q` | query | a string | yes |  |
| `page_size` | query | an integer | yes |  |
| `type` | query | a string, one of `PERSON`, `COMPANY` | yes | PERSON for contacts, COMPANY for companies. |

Returns the answer as the provider sends it, or `null` when it is empty.

### `api.contacts.get(…)`

`GET /api/contacts/{id}` · [docs](<https://github.com/agilecrm/rest-api#12-get-contact-by-id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (any JSON value), `type?` (a string), `created_time?` (any JSON value), `updated_time?` (an integer), `tags?` (a list, each a string), `properties?` (a list, each an object with `type?` (a string), `name?` (a string), `subtype?` (a string), `value?` (a string)), or `null` when the provider answers an empty 204.

### `api.contacts.create(…)`

`POST /api/contacts` · [docs](<https://github.com/agilecrm/rest-api#13-creating-a-contact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `properties` | body | a list, each an object with `type` (a string), `name` (a string), `subtype?` (a string), `value?` (a string) | yes | Fields as { type: "SYSTEM" or "CUSTOM", name, value }; a contact needs a first\_name. |
| `tags` | body | a list, each a string | no |  |

Returns an object with `id` (any JSON value), `type?` (a string), `created_time?` (any JSON value), `updated_time?` (an integer), `tags?` (a list, each a string), `properties?` (a list, each an object with `type?` (a string), `name?` (a string), `subtype?` (a string), `value?` (a string)).

### `api.contacts.update(…)`

`PUT /api/contacts/edit-properties` · [docs](<https://github.com/agilecrm/rest-api#14-update-properties-of-a-contact-by-id-partial-update>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | body | a string | yes |  |
| `properties` | body | a list, each an object with `type` (a string), `name` (a string), `subtype?` (a string), `value?` (a string) | yes | Fields as { type: "SYSTEM" or "CUSTOM", name, value }; a contact needs a first\_name. |

Returns an object with `id` (any JSON value), `type?` (a string), `created_time?` (any JSON value), `updated_time?` (an integer), `tags?` (a list, each a string), `properties?` (a list, each an object with `type?` (a string), `name?` (a string), `subtype?` (a string), `value?` (a string)).

### `api.companies.list(…)`

`POST /api/contacts/companies/list` · [docs](<https://github.com/agilecrm/rest-api#23-get-list-of-companies>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_size` | form | an integer | no |  |
| `global_sort_key` | form | a string | no | The key to sort by, such as -created\_time. |
| `cursor` | form | a string | no | The cursor of the last company of the page before. |

Returns a list, each an object with `id` (any JSON value), `type?` (a string), `created_time?` (any JSON value), `updated_time?` (an integer), `tags?` (a list, each a string), `properties?` (a list, each an object with `type?` (a string), `name?` (a string), `subtype?` (a string), `value?` (a string)), `cursor?` (a string).

### `api.deals.list(…)`

`GET /api/opportunity` · [docs](<https://github.com/agilecrm/rest-api#31-listing-deals>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_size` | query | an integer | no |  |

Yields each record: an object with `id` (an integer), `name?` (a string), `milestone?` (a string), `pipeline_id?` (any JSON value), `owner_id?` (a string), `close_date?` (an integer), `created_time?` (any JSON value), `cursor?` (a string).

Paged (`last`), read with `for await`.
