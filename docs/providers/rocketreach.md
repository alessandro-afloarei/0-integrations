# RocketReach

Generated from [`src/catalogue/rocketreach.ts`](../../src/catalogue/rocketreach.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.rocketreach.co/reference/rocketreach-api-account>
- Id: `rocketreach`, imported from `0-integrations/catalogue/rocketreach`
- Categories: sales
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.rocketreach.co/api/v2`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call in the `api-key` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | From the API section of your RocketReach account settings. Lookups and searches spend the account's credits. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.people.search(…)`

`POST /person/search` · [docs](<https://docs.rocketreach.co/reference/people-search-api>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | body | any JSON value | no | The search terms, such as { "current\_title": \["Software Engineer"\] }. |
| `page_size` | body | an integer | no | Results per page, 1 to 100 (10 by default). |
| `order_by` | body | a string, one of `relevance`, `popularity`, `score` | no |  |

Yields each record: an object with `id` (an integer), `name?` (a string), `current_title?` (a string), `current_employer?` (a string), `current_employer_id?` (an integer), `current_employer_domain?` (a string), `linkedin_url?` (a string), `location?` (a string).

Paged (`offset`), read with `for await`.

### `api.people.get(…)`

`GET /person/lookup` · [docs](<https://docs.rocketreach.co/reference/people-lookup-api>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no | The person's email. |
| `linkedin_url` | query | a string | no | The person's LinkedIn URL. |
| `id` | query | an integer | no | RocketReach's profile id. |
| `name` | query | a string | no | The person's name. Must specify along with current\_employer. |
| `current_employer` | query | a string | no | The person's current employer. Must specify along with name. |

Returns an object with `id` (an integer), `status?` (a string), `name?` (a string), `current_title?` (a string), `current_employer?` (a string), `linkedin_url?` (a string), `recommended_email?` (a string), `location?` (a string), or `null` when it is not found.

### `api.companies.search(…)`

`POST /searchCompany` · [docs](<https://docs.rocketreach.co/reference/company-search-api>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | body | any JSON value | no | The search terms, such as { "current\_title": \["Software Engineer"\] }. |
| `page_size` | body | an integer | no | Results per page, 1 to 100 (10 by default). |
| `order_by` | body | a string, one of `relevance`, `popularity`, `score` | no |  |

Yields each record: an object with `id` (an integer), `name?` (a string), `email_domain?` (a string), `industry_str?` (a string), `city?` (a string), `region?` (a string), `country_code?` (a string).

Paged (`offset`), read with `for await`.

### `api.companies.get(…)`

`GET /company/lookup/` · [docs](<https://docs.rocketreach.co/reference/company-lookup-api>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `domain` | query | a string | no | The company's domain (preferred). |
| `name` | query | a string | no | The company's name. |
| `linkedin_url` | query | a string | no | The company's LinkedIn URL. |
| `id` | query | an integer | no | RocketReach's company id. |

Returns an object with `id` (an integer), `name?` (a string), `domain?` (a string), `industry?` (a string), `num_employees?` (an integer), `year_founded?` (an integer), `rr_profile_url?` (a string), `description?` (a string), or `null` when it is not found.

## Webhook

HMAC-SHA256 of the raw body, base64, in the `x-rocketreach-signature` header.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/rocketreach`.
