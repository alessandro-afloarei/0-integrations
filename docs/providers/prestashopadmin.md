# PrestaShop Admin API

Generated from [`src/catalogue/prestashopadmin.ts`](../../src/catalogue/prestashopadmin.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `prestashopadmin`, imported from `0-integrations/catalogue/prestashopadmin`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://devdocs.prestashop-project.org/9/admin-api/authorization_server/internal_authorization/
- Base URL: `https://{host}/admin-api`

## Sign-in

### Token

What the person enters is posted to `https://{host}/admin-api/access_token` for a short-lived token, asked again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Shop host | the person |  |  | Your PrestaShop 9 shop's host name, without https:// (shop.example.com), with its port if it is not 443 (shop.example.com:8443) and the subfolder it is installed in, if any (example.com/prestashop). In production mode the Admin API needs HTTPS: a shop on plain HTTP, or with a certificate that is not publicly trusted, cannot connect. Nor can a multistore shop with the Admin API's multistore feature turned on, where every request must name a shop. |
| `clientId` | Client ID | the person |  |  | Make an API client under Advanced Parameters, then Admin API (on by default in PrestaShop 9), with the product_read scope alone, and give its Client ID. |
| `clientSecret` | Client secret | the person, secret |  |  | The client secret, shown once when the client is saved. It gets a token for any scope its client has: product_read reads products, their combinations and images, and any of the client's tokens can also delete a product image, which the Admin API's description guards with no scope; any other scope the client is given (a write scope creates, changes and deletes) the secret can use too. |

```ts
import { prestashopadmin } from '0-integrations/catalogue/prestashopadmin';

// In integrations({ ... }):
entries: [prestashopadmin],

// The person's form posts { secret: { clientSecret }, values: { host, clientId } } to https://app.example.com/api/integrations/connect/prestashopadmin.
const api = await app.open(prestashopadmin, connectionId, owner);
const answer = await api?.products.list();
```

## Operations

A key ending in `?` may be missing or null.

### `products.list`

`GET /products` · [docs](https://devdocs.prestashop-project.org/9/admin-api/swagger-doc/)

Returns a list, each an object with `productId` (an integer), `type?` (a string), `enabled?` (a boolean), `name?` (a string), `quantity?` (an integer), `priceTaxExcluded?` (a number), `priceTaxIncluded?` (a number), `category?` (a string).

Paged (`page`): a walk reads each answer.

### `products.get`

`GET /products/{productId}` · [docs](https://devdocs.prestashop-project.org/9/admin-api/swagger-doc/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `productId` | path | a string | yes |  |

Returns an object with `productId` (an integer), `type?` (a string), `enabled?` (a boolean), `reference?` (a string), `quantity?` (an integer), `priceTaxExcluded?` (a number), `priceTaxIncluded?` (a number), `visibility?` (a string), or null when it is not found.

### `products.search`

`GET /products/search` · [docs](https://devdocs.prestashop-project.org/9/admin-api/swagger-doc/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `phrase` | query | a string | yes | The words to find. |
| `resultsLimit` | query | an integer | yes | The most results to return. |
| `isoCode` | query | a string | yes | A currency's ISO code (EUR, USD) for the prices. |

Returns a list, each an object with `productId` (an integer), `name?` (a string), `priceTaxIncl?` (a number), `priceTaxExcl?` (a number), `stock?` (an integer), `availableOutOfStock?` (a boolean).

Paged (`page`): a walk reads each answer.
