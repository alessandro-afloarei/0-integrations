# Fatture in Cloud

Generated from [`src/catalogue/fattureincloud.ts`](../../src/catalogue/fattureincloud.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `fattureincloud`, imported from `0-integrations/catalogue/fattureincloud`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.fattureincloud.it/docs/authentication/code-flow/vanilla-code/
- Base URL: `https://api-v2.fattureincloud.it/c/{companyId}`

## Sign-in

### OAuth 2

The person consents at `https://api-v2.fattureincloud.it/oauth/authorize`; the code is exchanged at `https://api-v2.fattureincloud.it/oauth/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `companyId` | Company ID | the person |  |  | The company's number: in the Fatture in Cloud web app, at the top left of the page, next to the company name. |
| `accessToken` | Access token | the person, secret |  |  | Made in Fatture in Cloud under Settings, then Connected Applications, for the app's Client ID, with the company and these permissions: clients read and write, issued invoices read, received documents read, products read and settings read. It never expires. |

- Scopes asked: `entity.clients:r`, `entity.clients:a`, `issued_documents.invoices:r`, `received_documents:r`, `products:r`, `settings:r`.
- Refresh: a grant with a refresh token is refreshed at `https://api-v2.fattureincloud.it/oauth/token`.
- Revoke: none declared.

```ts
import { fattureincloud } from '0-integrations/catalogue/fattureincloud';

// In integrations({ ... }):
entries: [fattureincloud],
oauth: { fattureincloud: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/fattureincloud; the person starts with a form posted to https://app.example.com/api/integrations/connect/fattureincloud.
const api = await app.open(fattureincloud, connectionId, owner);
const answer = await api?.clients.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `companyId` | Company ID | the person |  |  | The company's number: in the Fatture in Cloud web app, at the top left of the page, next to the company name. |
| `accessToken` | Access token | the person, secret |  |  | Made in Fatture in Cloud under Settings, then Connected Applications, for the app's Client ID, with the company and these permissions: clients read and write, issued invoices read, received documents read, products read and settings read. It never expires. |

```ts
import { fattureincloud } from '0-integrations/catalogue/fattureincloud';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(fattureincloud, 'key')],

// The person's form posts { secret: { accessToken }, values: { companyId } } to https://app.example.com/api/integrations/connect/fattureincloud.
const api = await app.open(fattureincloud, connectionId, owner);
const answer = await api?.clients.list();
```

## Operations

A key ending in `?` may be missing or null.

### `clients.list`

`GET /entities/clients` · [docs](https://github.com/fattureincloud/openapi-fattureincloud/blob/master/openapi.yaml)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sort` | query | a string | no | Comma-separated fields; a leading - descends. |
| `q` | query | a string | no | A query that filters the results. |
| `per_page` | query | an integer | no | At most 100. |

Returns an object with `data` (a list, each an object with `id` (an integer), `code?` (a string), `name?` (a string), `type?` (a string), `vat_number?` (a string), `tax_code?` (a string), `email?` (a string), `updated_at?` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `clients.get`

`GET /entities/clients/{client_id}` · [docs](https://github.com/fattureincloud/openapi-fattureincloud/blob/master/openapi.yaml)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `client_id` | path | an integer | yes |  |

Returns an object with `data` (an object with `id` (an integer), `code?` (a string), `name?` (a string), `type?` (a string), `vat_number?` (a string), `tax_code?` (a string), `email?` (a string), `updated_at?` (a string)).

### `clients.create`

`POST /entities/clients` · [docs](https://github.com/fattureincloud/openapi-fattureincloud/blob/master/openapi.yaml)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `data` | body | an object with `name` (a string), `code?` (a string), `type?` (a string), `first_name?` (a string), `last_name?` (a string), `contact_person?` (a string), `vat_number?` (a string), `tax_code?` (a string), `address_street?` (a string), `address_postal_code?` (a string), `address_city?` (a string), `address_province?` (a string), `country?` (a string), `country_iso?` (a string), `email?` (a string), `certified_email?` (a string), `phone?` (a string), `notes?` (a string) | yes | type is company, person, pa or condo. |

Returns an object with `data` (an object with `id` (an integer), `code?` (a string), `name?` (a string), `type?` (a string), `vat_number?` (a string), `tax_code?` (a string), `email?` (a string), `updated_at?` (a string)).

### `invoices.list`

`GET /issued_documents` · [docs](https://github.com/fattureincloud/openapi-fattureincloud/blob/master/openapi.yaml)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `type` | query | `invoice` | yes | Issued documents of type invoice. |
| `sort` | query | a string | no | Comma-separated fields; a leading - descends. |
| `q` | query | a string | no | A query that filters the results. |
| `per_page` | query | an integer | no | At most 100. |

Returns an object with `data` (a list, each an object with `id` (an integer), `type?` (a string), `number?` (an integer), `numeration?` (a string), `date?` (a string), `entity?` (an object with `id?` (an integer), `name?` (a string)), `amount_gross?` (a number), `updated_at?` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `invoices.get`

`GET /issued_documents/{document_id}` · [docs](https://github.com/fattureincloud/openapi-fattureincloud/blob/master/openapi.yaml)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `document_id` | path | an integer | yes |  |

Returns an object with `data` (an object with `id` (an integer), `type?` (a string), `number?` (an integer), `numeration?` (a string), `date?` (a string), `entity?` (an object with `id?` (an integer), `name?` (a string)), `amount_gross?` (a number), `updated_at?` (a string)).

### `expenses.list`

`GET /received_documents` · [docs](https://github.com/fattureincloud/openapi-fattureincloud/blob/master/openapi.yaml)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `type` | query | `expense` | yes | Received documents of type expense. |
| `sort` | query | a string | no | Comma-separated fields; a leading - descends. |
| `q` | query | a string | no | A query that filters the results. |
| `per_page` | query | an integer | no | At most 100. |

Returns an object with `data` (a list, each an object with `id` (an integer), `type?` (a string), `date?` (a string), `category?` (a string), `entity?` (an object with `id?` (an integer), `name?` (a string)), `amount_gross?` (a number), `updated_at?` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `expenses.get`

`GET /received_documents/{document_id}` · [docs](https://github.com/fattureincloud/openapi-fattureincloud/blob/master/openapi.yaml)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `document_id` | path | an integer | yes |  |

Returns an object with `data` (an object with `id` (an integer), `type?` (a string), `date?` (a string), `category?` (a string), `entity?` (an object with `id?` (an integer), `name?` (a string)), `amount_gross?` (a number), `updated_at?` (a string)).

### `products.list`

`GET /products` · [docs](https://github.com/fattureincloud/openapi-fattureincloud/blob/master/openapi.yaml)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sort` | query | a string | no | Comma-separated fields; a leading - descends. |
| `q` | query | a string | no | A query that filters the results. |
| `per_page` | query | an integer | no | At most 100. |

Returns an object with `data` (a list, each an object with `id` (an integer), `name?` (a string), `code?` (a string), `net_price?` (a number), `gross_price?` (a number), `measure?` (a string), `category?` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `vatTypes.list`

`GET /info/vat_types` · [docs](https://github.com/fattureincloud/openapi-fattureincloud/blob/master/openapi.yaml)

Returns an object with `data` (a list, each an object with `id` (an integer), `value?` (a number), `description?` (a string), `notes?` (a string), `e_invoice?` (a boolean)).
