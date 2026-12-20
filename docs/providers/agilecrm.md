# Agile CRM

Generated from [`src/catalogue/agilecrm.ts`](../../src/catalogue/agilecrm.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://github.com/agilecrm/rest-api#authentication->
- Import: `import { agilecrm } from '0-integrations/catalogue/agilecrm'`
- Categories: crm
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{domain}.agilecrm.com/dev`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{email}` and password `{apiKey}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `domain` | Agile CRM domain | the user | The subdomain your account is on: acme in acme.agilecrm.com. |
| `email` | Agile CRM email | the user | The email address you sign in with. |
| `apiKey` | REST API key | the user, secret | Under Admin Settings, then API \& Analytics: the first key, the one for the REST client. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.contacts.list(…)`

`GET /api/contacts` · [docs](<https://github.com/agilecrm/rest-api#11-listing-contacts->)

| Parameter | In | Type | Required |
|---|---|---|---|
| `page_size` | query | `integer` | no |

Yields `{ id: unknown; type?: string; created_time?: unknown; updated_time?: integer; tags?: string[]; properties?: { type?: string; name?: string; subtype?: string; value?: string }[]; cursor?: string }`; empty 204 ends the walk.

Paged (`last`), read with `for await`.

### `api.contacts.search(…)`

`GET /api/search` · [docs](<https://github.com/agilecrm/rest-api#111-search-contactscompanies>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `q` | query | `string` | yes |  |
| `page_size` | query | `integer` | yes |  |
| `type` | query | `string` (`PERSON`, `COMPANY`) | yes | PERSON for contacts, COMPANY for companies. |

Returns provider response as-is (or `null` when empty).

### `api.contacts.get(…)`

`GET /api/contacts/{id}` · [docs](<https://github.com/agilecrm/rest-api#12-get-contact-by-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: unknown; type?: string; created_time?: unknown; updated_time?: integer; tags?: string[]; properties?: { type?: string; name?: string; subtype?: string; value?: string }[] }` (or `null` on empty 204).

### `api.contacts.create(…)`

`POST /api/contacts` · [docs](<https://github.com/agilecrm/rest-api#13-creating-a-contact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `properties` | body | `{ type: string; name: string; subtype?: string; value?: string }[]` | yes | Fields as { type: "SYSTEM" or "CUSTOM", name, value }; a contact needs a first\_name. |
| `tags` | body | `string[]` | no |  |

Returns `{ id: unknown; type?: string; created_time?: unknown; updated_time?: integer; tags?: string[]; properties?: { type?: string; name?: string; subtype?: string; value?: string }[] }`.

### `api.contacts.update(…)`

`PUT /api/contacts/edit-properties` · [docs](<https://github.com/agilecrm/rest-api#14-update-properties-of-a-contact-by-id-partial-update>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | body | `string` | yes |  |
| `properties` | body | `{ type: string; name: string; subtype?: string; value?: string }[]` | yes | Fields as { type: "SYSTEM" or "CUSTOM", name, value }; a contact needs a first\_name. |

Returns `{ id: unknown; type?: string; created_time?: unknown; updated_time?: integer; tags?: string[]; properties?: { type?: string; name?: string; subtype?: string; value?: string }[] }`.

### `api.companies.list(…)`

`POST /api/contacts/companies/list` · [docs](<https://github.com/agilecrm/rest-api#23-get-list-of-companies>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_size` | form | `integer` | no |  |
| `global_sort_key` | form | `string` | no | The key to sort by, such as -created\_time. |
| `cursor` | form | `string` | no | The cursor of the last company of the page before. |

Returns `{ id: unknown; type?: string; created_time?: unknown; updated_time?: integer; tags?: string[]; properties?: { type?: string; name?: string; subtype?: string; value?: string }[]; cursor?: string }[]`.

### `api.deals.list(…)`

`GET /api/opportunity` · [docs](<https://github.com/agilecrm/rest-api#31-listing-deals>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `page_size` | query | `integer` | no |

Yields `{ id: integer; name?: string; milestone?: string; pipeline_id?: unknown; owner_id?: string; close_date?: integer; created_time?: unknown; cursor?: string }`.

Paged (`last`), read with `for await`.
