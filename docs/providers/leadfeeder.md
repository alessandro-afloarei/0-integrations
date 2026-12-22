# Leadfeeder (formerly Dealfront)

Generated from [`src/catalogue/leadfeeder.ts`](../../src/catalogue/leadfeeder.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.leadfeeder.com/api/public/authentication-354547m0>
- Import: `import { leadfeeder } from '0-integrations/catalogue/leadfeeder'`
- Categories: sales
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.leadfeeder.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `x-api-key` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | For your own Leadfeeder user, under Settings, then Personal, then API Keys: Leadfeeder asks an integration used by more than one person to use OAuth 2.0. Reading a contact's or a company's details spends the account's credits. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.contacts.search(…)`

`POST /v1/contacts/search` · [docs](<https://docs.leadfeeder.com/api/public/search-contacts-4008959e0>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_id` | query | `string` | yes | The Leadfeeder account, from List Accounts. |
| `page[size]` | query | `integer` | no | Items per page, 1 to 100 (20 by default). |
| `emails` | body | `string[]` | no |  |
| `search_terms` | body | `string[]` | no | Matched against the contact's full name and title. |
| `company_ids` | body | `string[]` | no |  |

Yields `{ id: string; type: string; attributes: { full_name?: string; hierarchy_level?: string } }`.

Paged (`cursor`), read with `for await`.

### `api.contacts.get(…)`

`GET /v1/contacts/{id}` · [docs](<https://docs.leadfeeder.com/api/public/get-contact-details-4008957e0>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes |  |
| `account_id` | query | `string` | yes | The Leadfeeder account, from List Accounts. |

Returns `{ data: { id: string; type: string; attributes: { first_name?: string; last_name?: string; title?: string; hierarchy_level?: string } } }` (or `null` on 404).

### `api.companies.search(…)`

`POST /v1/companies/search` · [docs](<https://docs.leadfeeder.com/api/public/search-companies-4008955e0>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_id` | query | `string` | yes | The Leadfeeder account, from List Accounts. |
| `page[size]` | query | `integer` | no | Items per page, 1 to 100 (20 by default). |
| `search_terms` | body | `string[]` | yes | Matched against the company's names and domains. The search needs at least one criterion: this, or locations, industries, employee\_ranges, revenue, icp\_ids or filters. |

Yields `{ id: string; type: string; attributes: { name: string; url?: string; employee_range?: string } }`.

Paged (`cursor`), read with `for await`.

### `api.companies.get(…)`

`GET /v1/companies/{id}` · [docs](<https://docs.leadfeeder.com/api/public/get-company-details-4008951e0>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes |  |
| `account_id` | query | `string` | yes | The Leadfeeder account, from List Accounts. |

Returns `{ data: { id: string; type: string; attributes: { name: string; url?: string; app_url?: string; employee_range?: string } } }` (or `null` on 404).
