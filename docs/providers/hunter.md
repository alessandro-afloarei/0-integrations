# Hunter

Generated from [`src/catalogue/hunter.ts`](../../src/catalogue/hunter.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `hunter`, imported from `0-integrations/catalogue/hunter`
- Categories: sales
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://hunter.io/api-documentation/v2#authentication
- Base URL: `https://api.hunter.io/v2`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | From the API keys page of your Hunter dashboard. Domain searches and enrichments spend the account's credits. |

```ts
import { hunter } from '0-integrations/catalogue/hunter';

// In integrations({ ... }):
entries: [hunter],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/hunter.
const api = await app.open(hunter, connectionId, owner);
const answer = await api?.people.search({ domain: … });
```

## Operations

A key ending in `?` may be missing or null.

### `people.search`

`GET /domain-search` · [docs](https://hunter.io/api-documentation/v2#domain-search)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `domain` | query | a string | yes | The company's domain, such as stripe.com. Hunter takes a domain or a company name; the domain wins. |
| `company` | query | a string | no |  |
| `limit` | query | an integer | no | Email addresses per page, 10 by default, at most 100. |

Returns an object with `data` (an object with `emails` (a list, each an object with `value` (a string), `first_name?` (a string), `last_name?` (a string), `position?` (a string), `department?` (a string), `linkedin?` (a string), `confidence?` (an integer))).

Paged (`offset`): a walk reads the records at `data.emails`.

### `people.get`

`GET /people/find` · [docs](https://hunter.io/api-documentation/v2#email-enrichment)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no | The person's email; with both, linkedin_handle wins. |
| `linkedin_handle` | query | a string | no | The person's LinkedIn handle. |

Give every argument of at least one set: `email`; or `linkedin_handle`.

Returns an object with `data` (an object with `id` (a string), `email` (a string), `name?` (an object with `fullName?` (a string)), `location?` (a string), `employment?` (an object with `domain?` (a string), `name?` (a string), `title?` (a string)), `linkedin?` (an object with `handle?` (a string))), or null when it is not found.

### `companies.search`

`POST /discover` · [docs](https://hunter.io/api-documentation/v2#discover)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | body | a string | yes | The companies in plain words, such as "Companies in Europe in the Tech Industry". Hunter takes this or at least one filter; to page an assistant search the same way each time, it recommends sending back the `meta.filters` of the first page as filters instead. |
| `limit` | body | an integer | no | Companies per page, at most 100 (the default). |

Returns an object with `data` (a list, each an object with `domain` (a string), `organization?` (a string), `industry?` (a string), `headcount?` (a string), `country?` (a string)).

Paged (`offset`): a walk reads the records at `data`.

### `companies.get`

`GET /companies/find` · [docs](https://hunter.io/api-documentation/v2#company-enrichment)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `domain` | query | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `domain` (a string), `name?` (a string), `description?` (a string), `foundedYear?` (an integer), `category?` (an object with `industry?` (a string)), `metrics?` (an object with `employees?` (a string)), `linkedin?` (an object with `handle?` (a string))), or null when it is not found.
