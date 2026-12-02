# Leadfeeder (formerly Dealfront)

Generated from [`src/catalogue/leadfeeder.ts`](../../src/catalogue/leadfeeder.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `leadfeeder`, imported from `0-integrations/catalogue/leadfeeder`
- Categories: sales
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.leadfeeder.com/api/public/authentication-354547m0
- Base URL: `https://api.leadfeeder.com`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Leadfeeder user, under Settings, then Personal, then API Keys: Leadfeeder asks an integration used by more than one person to use OAuth 2.0. Reading a contact's or a company's details spends the account's credits. |

```ts
import { leadfeeder } from '0-integrations/catalogue/leadfeeder';

// In integrations({ ... }):
entries: [leadfeeder],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/leadfeeder.
const api = await app.open(leadfeeder, connectionId, owner);
const answer = await api?.contacts.search({ account_id: … });
```

## Operations

A key ending in `?` may be missing or null.

### `contacts.search`

`POST /v1/contacts/search` · [docs](https://docs.leadfeeder.com/api/public/search-contacts-4008959e0)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_id` | query | a string | yes | The Leadfeeder account, from List Accounts. |
| `page[size]` | query | an integer | no | Items per page, 1 to 100 (20 by default). |
| `emails` | body | a list, each a string | no |  |
| `search_terms` | body | a list, each a string | no | Matched against the contact's full name and title. |
| `company_ids` | body | a list, each a string | no |  |

Returns an object with `data` (a list, each an object with `id` (a string), `type` (a string), `attributes` (an object with `full_name?` (a string), `hierarchy_level?` (a string))).

Paged (`cursor`): a walk reads the records at `data`.

### `contacts.get`

`GET /v1/contacts/{id}` · [docs](https://docs.leadfeeder.com/api/public/get-contact-details-4008957e0)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `account_id` | query | a string | yes | The Leadfeeder account, from List Accounts. |

Returns an object with `data` (an object with `id` (a string), `type` (a string), `attributes` (an object with `first_name?` (a string), `last_name?` (a string), `title?` (a string), `hierarchy_level?` (a string))), or null when it is not found.

### `companies.search`

`POST /v1/companies/search` · [docs](https://docs.leadfeeder.com/api/public/search-companies-4008955e0)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_id` | query | a string | yes | The Leadfeeder account, from List Accounts. |
| `page[size]` | query | an integer | no | Items per page, 1 to 100 (20 by default). |
| `search_terms` | body | a list, each a string | yes | Matched against the company's names and domains. The search needs at least one criterion: this, or locations, industries, employee_ranges, revenue, icp_ids or filters. |

Returns an object with `data` (a list, each an object with `id` (a string), `type` (a string), `attributes` (an object with `name` (a string), `url?` (a string), `employee_range?` (a string))).

Paged (`cursor`): a walk reads the records at `data`.

### `companies.get`

`GET /v1/companies/{id}` · [docs](https://docs.leadfeeder.com/api/public/get-company-details-4008951e0)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `account_id` | query | a string | yes | The Leadfeeder account, from List Accounts. |

Returns an object with `data` (an object with `id` (a string), `type` (a string), `attributes` (an object with `name` (a string), `url?` (a string), `app_url?` (a string), `employee_range?` (a string))), or null when it is not found.
