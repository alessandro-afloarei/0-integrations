# People Data Labs

Generated from [`src/catalogue/peopledatalabs.ts`](../../src/catalogue/peopledatalabs.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `peopledatalabs`, imported from `0-integrations/catalogue/peopledatalabs`
- Categories: sales
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.peopledatalabs.com/docs/authentication
- Base URL: `https://api.peopledatalabs.com/v5`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | From the API Dashboard, under Account, then API Keys. Enrichments and searches spend the account's credits. |

```ts
import { peopledatalabs } from '0-integrations/catalogue/peopledatalabs';

// In integrations({ ... }):
entries: [peopledatalabs],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/peopledatalabs.
const api = await app.open(peopledatalabs, connectionId, owner);
const answer = await api?.people.search({ query: … });
```

## Operations

A key ending in `?` may be missing or null.

### `people.search`

`POST /person/search` · [docs](https://docs.peopledatalabs.com/docs/reference-person-search-api)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | body | any JSON value | yes | An Elasticsearch (v7.7) query; the API also takes `sql` in its place, never both. |
| `size` | body | an integer | no | Records to return, 1 to 100 (1 by default); each spends a credit. |
| `scroll_token` | body | a string | no | The previous answer's `scroll_token`, for the next batch. |

Returns an object with `data` (a list, each an object with `id` (a string), `full_name?` (a string), `job_title?` (a string), `job_company_id?` (a string), `job_company_name?` (a string), `linkedin_url?` (a string)), `total?` (an integer), `scroll_token?` (a string).

### `people.get`

`GET /person/enrich` · [docs](https://docs.peopledatalabs.com/docs/reference-person-enrichment-api)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `profile` | query | a string | no | A social profile URL, such as a LinkedIn one. |
| `email` | query | a string | no | An email the person has used. |
| `phone` | query | a string | no | A phone number, starting with + and the country code. |

Give every argument of at least one set: `profile`; or `email`; or `phone`.

Returns an object with `likelihood?` (an integer), `data` (an object with `id` (a string), `full_name?` (a string), `job_title?` (a string), `job_company_id?` (a string), `job_company_name?` (a string), `linkedin_url?` (a string)), or null when it is not found.

### `companies.search`

`POST /company/search` · [docs](https://docs.peopledatalabs.com/docs/reference-company-search-api)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | body | any JSON value | yes | An Elasticsearch (v7.7) query; the API also takes `sql` in its place, never both. |
| `size` | body | an integer | no | Records to return, 1 to 100 (1 by default); each spends a credit. |
| `scroll_token` | body | a string | no | The previous answer's `scroll_token`, for the next batch. |

Returns an object with `data` (a list, each an object with `id` (a string), `name?` (a string), `display_name?` (a string), `website?` (a string), `linkedin_url?` (a string), `industry?` (a string), `size?` (a string)), `total?` (an integer), `scroll_token?` (a string).

### `companies.get`

`GET /company/enrich` · [docs](https://docs.peopledatalabs.com/docs/reference-company-enrichment-api)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | query | a string | no | The company's name. |
| `ticker` | query | a string | no | The stock ticker, if publicly traded. |
| `website` | query | a string | no | The company's website. |
| `profile` | query | a string | no | The company's social profile. |
| `pdl_id` | query | a string | no | The company's PDL ID. |

Give every argument of at least one set: `pdl_id`; or `name`; or `ticker`; or `website`; or `profile`.

Returns an object with `id` (a string), `name?` (a string), `display_name?` (a string), `website?` (a string), `linkedin_url?` (a string), `industry?` (a string), `size?` (a string), `likelihood?` (an integer), or null when it is not found.
