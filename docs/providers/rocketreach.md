# RocketReach

Generated from [`src/catalogue/rocketreach.ts`](../../src/catalogue/rocketreach.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.rocketreach.co/reference/rocketreach-api-account>
- Import: `import { rocketreach } from '0-integrations/catalogue/rocketreach'`
- Categories: sales
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.rocketreach.co/api/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `api-key` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | From the API section of your RocketReach account settings. Lookups and searches spend the account's credits. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.people.search(…)`

`POST /person/search` · [docs](<https://docs.rocketreach.co/reference/people-search-api>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | body | `unknown` | no | The search terms, such as { "current\_title": \["Software Engineer"\] }. |
| `page_size` | body | `integer` | no | Results per page, 1 to 100 (10 by default). |
| `order_by` | body | `string` (`relevance`, `popularity`, `score`) | no |  |

Yields `{ id: integer; name?: string; current_title?: string; current_employer?: string; current_employer_id?: integer; current_employer_domain?: string; linkedin_url?: string; location?: string }`.

Paged (`offset`), read with `for await`.

### `api.people.get(…)`

`GET /person/lookup` · [docs](<https://docs.rocketreach.co/reference/people-lookup-api>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | `string` | no | The person's email. |
| `linkedin_url` | query | `string` | no | The person's LinkedIn URL. |
| `id` | query | `integer` | no | RocketReach's profile id. |
| `name` | query | `string` | no | The person's name. Must specify along with current\_employer. |
| `current_employer` | query | `string` | no | The person's current employer. Must specify along with name. |

Returns `{ id: integer; status?: string; name?: string; current_title?: string; current_employer?: string; linkedin_url?: string; recommended_email?: string; location?: string }` (or `null` on 404).

### `api.companies.search(…)`

`POST /searchCompany` · [docs](<https://docs.rocketreach.co/reference/company-search-api>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | body | `unknown` | no | The search terms, such as { "current\_title": \["Software Engineer"\] }. |
| `page_size` | body | `integer` | no | Results per page, 1 to 100 (10 by default). |
| `order_by` | body | `string` (`relevance`, `popularity`, `score`) | no |  |

Yields `{ id: integer; name?: string; email_domain?: string; industry_str?: string; city?: string; region?: string; country_code?: string }`.

Paged (`offset`), read with `for await`.

### `api.companies.get(…)`

`GET /company/lookup/` · [docs](<https://docs.rocketreach.co/reference/company-lookup-api>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `domain` | query | `string` | no | The company's domain (preferred). |
| `name` | query | `string` | no | The company's name. |
| `linkedin_url` | query | `string` | no | The company's LinkedIn URL. |
| `id` | query | `integer` | no | RocketReach's company id. |

Returns `{ id: integer; name?: string; domain?: string; industry?: string; num_employees?: integer; year_founded?: integer; rr_profile_url?: string; description?: string }` (or `null` on 404).

## Webhook

HMAC-SHA256 of the raw body (base64) in `x-rocketreach-signature`.

Webhook endpoint: `<baseUrl>/webhooks/rocketreach`.
