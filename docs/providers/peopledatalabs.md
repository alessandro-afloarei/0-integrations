# People Data Labs

Generated from [`src/catalogue/peopledatalabs.ts`](../../src/catalogue/peopledatalabs.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.peopledatalabs.com/docs/authentication>
- Import: `import { peopledatalabs } from '0-integrations/catalogue/peopledatalabs'`
- Categories: sales
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.peopledatalabs.com/v5`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### Key

The user enters a key, sent on every call in the `x-api-key` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | From the API Dashboard, under Account, then API Keys. Enrichments and searches spend the account's credits. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.people.search(…)`

`POST /person/search` · [docs](<https://docs.peopledatalabs.com/docs/reference-person-search-api>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | body | `unknown` | yes | An Elasticsearch (v7.7) query; the API also takes `sql` in its place, never both. |
| `size` | body | `integer` | no | Records to return, 1 to 100 (1 by default); each spends a credit. |
| `scroll_token` | body | `string` | no | The previous answer's `scroll_token`, for the next batch. |

Returns `{ data: { id: string; full_name?: string; job_title?: string; job_company_id?: string; job_company_name?: string; linkedin_url?: string }[]; total?: integer; scroll_token?: string }`.

### `api.people.get(…)`

`GET /person/enrich` · [docs](<https://docs.peopledatalabs.com/docs/reference-person-enrichment-api>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `profile` | query | `string` | no | A social profile URL, such as a LinkedIn one. |
| `email` | query | `string` | no | An email the person has used. |
| `phone` | query | `string` | no | A phone number, starting with + and the country code. |

Require at least one set: `profile`; or `email`; or `phone`.

Returns `{ likelihood?: integer; data: { id: string; full_name?: string; job_title?: string; job_company_id?: string; job_company_name?: string; linkedin_url?: string } }` (or `null` on 404).

### `api.companies.search(…)`

`POST /company/search` · [docs](<https://docs.peopledatalabs.com/docs/reference-company-search-api>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | body | `unknown` | yes | An Elasticsearch (v7.7) query; the API also takes `sql` in its place, never both. |
| `size` | body | `integer` | no | Records to return, 1 to 100 (1 by default); each spends a credit. |
| `scroll_token` | body | `string` | no | The previous answer's `scroll_token`, for the next batch. |

Returns `{ data: { id: string; name?: string; display_name?: string; website?: string; linkedin_url?: string; industry?: string; size?: string }[]; total?: integer; scroll_token?: string }`.

### `api.companies.get(…)`

`GET /company/enrich` · [docs](<https://docs.peopledatalabs.com/docs/reference-company-enrichment-api>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | query | `string` | no | The company's name. |
| `ticker` | query | `string` | no | The stock ticker, if publicly traded. |
| `website` | query | `string` | no | The company's website. |
| `profile` | query | `string` | no | The company's social profile. |
| `pdl_id` | query | `string` | no | The company's PDL ID. |

Require at least one set: `pdl_id`; or `name`; or `ticker`; or `website`; or `profile`.

Returns `{ id: string; name?: string; display_name?: string; website?: string; linkedin_url?: string; industry?: string; size?: string; likelihood?: integer }` (or `null` on 404).
