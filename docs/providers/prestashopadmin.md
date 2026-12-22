# PrestaShop Admin API

Generated from [`src/catalogue/prestashopadmin.ts`](../../src/catalogue/prestashopadmin.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://devdocs.prestashop-project.org/9/admin-api/authorization_server/internal_authorization/>
- Import: `import { prestashopadmin } from '0-integrations/catalogue/prestashopadmin'`
- Categories: ecommerce
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}/admin-api`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Token

Credentials are posted to `https://{host}/admin-api/access_token` for a short-lived token, sent as a Bearer token in `authorization` and renewed on expiry or 401; nothing is revoked.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `host` | Shop host | the user | Your PrestaShop 9 shop's host name, without https:// (shop.example.com), with its port if it is not 443 (shop.example.com:8443) and the subfolder it is installed in, if any (example.com/prestashop). In production mode the Admin API needs HTTPS: a shop on plain HTTP, or with a certificate that is not publicly trusted, cannot connect. Nor can a multistore shop with the Admin API's multistore feature turned on, where every request must name a shop. |
| `clientId` | Client ID | the user | Make an API client under Advanced Parameters, then Admin API (on by default in PrestaShop 9), with the product\_read scope alone, and give its Client ID. |
| `clientSecret` | Client secret | the user, secret | The client secret, shown once when the client is saved. It gets a token for any scope its client has: product\_read reads products, their combinations and images, and any of the client's tokens can also delete a product image, which the Admin API's description guards with no scope; any other scope the client is given (a write scope creates, changes and deletes) the secret can use too. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.products.list(…)`

`GET /products` · [docs](<https://devdocs.prestashop-project.org/9/admin-api/swagger-doc/>)

Yields `{ productId: integer; type?: string; enabled?: boolean; name?: string; quantity?: integer; priceTaxExcluded?: number; priceTaxIncluded?: number; category?: string }`.

Paged (`page`), read with `for await`.

### `api.products.get(…)`

`GET /products/{productId}` · [docs](<https://devdocs.prestashop-project.org/9/admin-api/swagger-doc/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `productId` | path | `string` | yes |

Returns `{ productId: integer; type?: string; enabled?: boolean; reference?: string; quantity?: integer; priceTaxExcluded?: number; priceTaxIncluded?: number; visibility?: string }` (or `null` on 404).

### `api.products.search(…)`

`GET /products/search` · [docs](<https://devdocs.prestashop-project.org/9/admin-api/swagger-doc/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `phrase` | query | `string` | yes | The words to find. |
| `resultsLimit` | query | `integer` | yes | The most results to return. |
| `isoCode` | query | `string` | yes | A currency's ISO code (EUR, USD) for the prices. |

Yields `{ productId: integer; name?: string; priceTaxIncl?: number; priceTaxExcl?: number; stock?: integer; availableOutOfStock?: boolean }`.

Paged (`page`), read with `for await`.
