# Hunter

Generated from [`src/catalogue/hunter.ts`](../../src/catalogue/hunter.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://hunter.io/api-documentation/v2#authentication>
- Import: `import { hunter } from '0-integrations/catalogue/hunter'`
- Categories: sales
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.hunter.io/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | From the API keys page of your Hunter dashboard. Domain searches and enrichments spend the account's credits. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.people.search(…)`

`GET /domain-search` · [docs](<https://hunter.io/api-documentation/v2#domain-search>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `domain` | query | `string` | yes | The company's domain, such as stripe.com. Hunter takes a domain or a company name; the domain wins. |
| `company` | query | `string` | no |  |
| `limit` | query | `integer` | no | Email addresses per page, 10 by default, at most 100. |

Yields `{ value: string; first_name?: string; last_name?: string; position?: string; department?: string; linkedin?: string; confidence?: integer }`.

Paged (`offset`), read with `for await`.

### `api.people.get(…)`

`GET /people/find` · [docs](<https://hunter.io/api-documentation/v2#email-enrichment>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | `string` | no | The person's email; with both, linkedin\_handle wins. |
| `linkedin_handle` | query | `string` | no | The person's LinkedIn handle. |

Require at least one set: `email`; or `linkedin_handle`.

Returns `{ data: { id: string; email: string; name?: { fullName?: string }; location?: string; employment?: { domain?: string; name?: string; title?: string }; linkedin?: { handle?: string } } }` (or `null` on 404).

### `api.companies.search(…)`

`POST /discover` · [docs](<https://hunter.io/api-documentation/v2#discover>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | body | `string` | yes | The companies in plain words, such as "Companies in Europe in the Tech Industry". Hunter takes this or at least one filter; to page an assistant search the same way each time, it recommends sending back the `meta.filters` of the first page as filters instead. |
| `limit` | body | `integer` | no | Companies per page, at most 100 (the default). |

Yields `{ domain: string; organization?: string; industry?: string; headcount?: string; country?: string }`.

Paged (`offset`), read with `for await`.

### `api.companies.get(…)`

`GET /companies/find` · [docs](<https://hunter.io/api-documentation/v2#company-enrichment>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `domain` | query | `string` | yes |

Returns `{ data: { id: string; domain: string; name?: string; description?: string; foundedYear?: integer; category?: { industry?: string }; metrics?: { employees?: string }; linkedin?: { handle?: string } } }` (or `null` on 404).
