# Fatture in Cloud

Generated from [`src/catalogue/fattureincloud.ts`](../../src/catalogue/fattureincloud.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.fattureincloud.it/docs/authentication/code-flow/vanilla-code/>
- Import: `import { fattureincloud } from '0-integrations/catalogue/fattureincloud'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api-v2.fattureincloud.it/c/{companyId}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.fattureincloud` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://api-v2.fattureincloud.it/oauth/authorize`; the code is exchanged at `https://api-v2.fattureincloud.it/oauth/token`; the access token is sent as a Bearer token in `authorization`.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `companyId` | Company ID | the user | The company's number: in the Fatture in Cloud web app, at the top left of the page, next to the company name. |

- Redirect URI: `<baseUrl>/callback/fattureincloud`.
- Scopes: `entity.clients:r`, `entity.clients:a`, `issued_documents.invoices:r`, `received_documents:r`, `products:r`, `settings:r`.
- Refresh: `https://api-v2.fattureincloud.it/oauth/token`.
- Revoke: none declared.

### Key

Use `signInWith(fattureincloud, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `companyId` | Company ID | the user | The company's number: in the Fatture in Cloud web app, at the top left of the page, next to the company name. |
| `accessToken` | Access token | the user, secret | Made in Fatture in Cloud under Settings, then Connected Applications, for the app's Client ID, with the company and these permissions: clients read and write, issued invoices read, received documents read, products read and settings read. It never expires. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.clients.list(…)`

`GET /entities/clients` · [docs](<https://github.com/fattureincloud/openapi-fattureincloud/blob/master/openapi.yaml>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sort` | query | `string` | no | Comma-separated fields; a leading - descends. |
| `q` | query | `string` | no | A query that filters the results. |
| `per_page` | query | `integer` | no | At most 100. |

Yields `{ id: integer; code?: string; name?: string; type?: string; vat_number?: string; tax_code?: string; email?: string; updated_at?: string }`.

Paged (`page`), read with `for await`.

### `api.clients.get(…)`

`GET /entities/clients/{client_id}` · [docs](<https://github.com/fattureincloud/openapi-fattureincloud/blob/master/openapi.yaml>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `client_id` | path | `integer` | yes |

Returns `{ data: { id: integer; code?: string; name?: string; type?: string; vat_number?: string; tax_code?: string; email?: string; updated_at?: string } }`.

### `api.clients.create(…)`

`POST /entities/clients` · [docs](<https://github.com/fattureincloud/openapi-fattureincloud/blob/master/openapi.yaml>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `data` | body | `{ name: string; code?: string; type?: string; first_name?: string; last_name?: string; contact_person?: string; vat_number?: string; tax_code?: string; address_street?: string; address_postal_code?: string; address_city?: string; address_province?: string; country?: string; country_iso?: string; email?: string; certified_email?: string; phone?: string; notes?: string }` | yes | type is company, person, pa or condo. |

Returns `{ data: { id: integer; code?: string; name?: string; type?: string; vat_number?: string; tax_code?: string; email?: string; updated_at?: string } }`.

### `api.invoices.list(…)`

`GET /issued_documents` · [docs](<https://github.com/fattureincloud/openapi-fattureincloud/blob/master/openapi.yaml>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `type` | query | `"invoice"` | yes | Issued documents of type invoice. |
| `sort` | query | `string` | no | Comma-separated fields; a leading - descends. |
| `q` | query | `string` | no | A query that filters the results. |
| `per_page` | query | `integer` | no | At most 100. |

Yields `{ id: integer; type?: string; number?: integer; numeration?: string; date?: string; entity?: { id?: integer; name?: string }; amount_gross?: number; updated_at?: string }`.

Paged (`page`), read with `for await`.

### `api.invoices.get(…)`

`GET /issued_documents/{document_id}` · [docs](<https://github.com/fattureincloud/openapi-fattureincloud/blob/master/openapi.yaml>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `document_id` | path | `integer` | yes |

Returns `{ data: { id: integer; type?: string; number?: integer; numeration?: string; date?: string; entity?: { id?: integer; name?: string }; amount_gross?: number; updated_at?: string } }`.

### `api.expenses.list(…)`

`GET /received_documents` · [docs](<https://github.com/fattureincloud/openapi-fattureincloud/blob/master/openapi.yaml>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `type` | query | `"expense"` | yes | Received documents of type expense. |
| `sort` | query | `string` | no | Comma-separated fields; a leading - descends. |
| `q` | query | `string` | no | A query that filters the results. |
| `per_page` | query | `integer` | no | At most 100. |

Yields `{ id: integer; type?: string; date?: string; category?: string; entity?: { id?: integer; name?: string }; amount_gross?: number; updated_at?: string }`.

Paged (`page`), read with `for await`.

### `api.expenses.get(…)`

`GET /received_documents/{document_id}` · [docs](<https://github.com/fattureincloud/openapi-fattureincloud/blob/master/openapi.yaml>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `document_id` | path | `integer` | yes |

Returns `{ data: { id: integer; type?: string; date?: string; category?: string; entity?: { id?: integer; name?: string }; amount_gross?: number; updated_at?: string } }`.

### `api.products.list(…)`

`GET /products` · [docs](<https://github.com/fattureincloud/openapi-fattureincloud/blob/master/openapi.yaml>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sort` | query | `string` | no | Comma-separated fields; a leading - descends. |
| `q` | query | `string` | no | A query that filters the results. |
| `per_page` | query | `integer` | no | At most 100. |

Yields `{ id: integer; name?: string; code?: string; net_price?: number; gross_price?: number; measure?: string; category?: string }`.

Paged (`page`), read with `for await`.

### `api.vatTypes.list(…)`

`GET /info/vat_types` · [docs](<https://github.com/fattureincloud/openapi-fattureincloud/blob/master/openapi.yaml>)

Returns `{ data: { id: integer; value?: number; description?: string; notes?: string; e_invoice?: boolean }[] }`.
