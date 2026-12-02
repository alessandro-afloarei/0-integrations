# Wix

Generated from [`src/catalogue/wix.ts`](../../src/catalogue/wix.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `wix`, imported from `0-integrations/catalogue/wix`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://dev.wix.com/docs/overview/auth-permissions/authentication-methods
- Base URL: `https://www.wixapis.com`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `siteId` | Site ID | the person |  |  | In your site's dashboard address, the part after /dashboard/. |
| `apiKey` | API key | the person, secret |  |  | An account owner or co-owner creates it in the API Keys Manager. Give it this site alone and the permissions Read v3 catalog (PII), Read products in v3 catalog, Read Orders and Read Contacts: a key can reach every site of the account and do what its permissions allow. Read Orders also shows each order's buyer, with their email, and its billing, shipping and recipient details, the final recipient's address and contact details among them. Read Contacts reads every contact of the site whole (names, emails, phones, addresses, birthdates, companies, job titles, pictures, labels, custom fields, marketing subscription status and last activity), each contact's activity log, and contacts deleted in the last 90 days. It stays valid until you revoke it. A store still on Wix Stores' first catalog version cannot use the product reads. |

```ts
import { wix } from '0-integrations/catalogue/wix';

// In integrations({ ... }):
entries: [wix],

// The person's form posts { secret: { apiKey }, values: { siteId } } to https://app.example.com/api/integrations/connect/wix.
const api = await app.open(wix, connectionId, owner);
const answer = await api?.products.list();
```

## Operations

A key ending in `?` may be missing or null.

### `products.list`

`POST /stores/v3/products/query` · [docs](https://dev.wix.com/docs/api-reference/business-solutions/stores/catalog-v3/products-v3/query-products)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | body | an object with `cursorPaging?` (an object with `limit?` (an integer)) | no | cursorPaging.limit: how many records a page holds, at most 100. |

Returns an object with `products` (a list, each an object with `id` (a string), `name?` (a string), `slug?` (a string), `visible?` (a boolean), `visibleInPos?` (a boolean), `createdDate?` (a string), `updatedDate?` (a string)).

Paged (`cursor`): a walk reads the records at `products`.

### `products.get`

`GET /stores/v3/products/{productId}` · [docs](https://dev.wix.com/docs/api-reference/business-solutions/stores/catalog-v3/products-v3/get-product)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `productId` | path | a string | yes |  |

Returns an object with `product` (an object with `id` (a string), `name?` (a string), `slug?` (a string), `visible?` (a boolean), `visibleInPos?` (a boolean), `createdDate?` (a string), `updatedDate?` (a string)).

### `orders.search`

`POST /ecom/v1/orders/search` · [docs](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/orders/search-orders)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `search` | body | an object with `cursorPaging?` (an object with `limit?` (an integer)) | no | cursorPaging.limit: how many records a page holds, at most 100. |

Returns an object with `orders` (a list, each an object with `id` (a string), `status?` (a string), `paymentStatus?` (a string), `currency?` (a string), `priceSummary?` (an object with `total?` (an object with `amount?` (a string))), `createdDate?` (a string), `updatedDate?` (a string)).

Paged (`cursor`): a walk reads the records at `orders`.

### `orders.get`

`GET /ecom/v1/orders/{id}` · [docs](https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/orders/get-order)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `order` (an object with `id` (a string), `status?` (a string), `paymentStatus?` (a string), `currency?` (a string), `priceSummary?` (an object with `total?` (an object with `amount?` (a string))), `createdDate?` (a string), `updatedDate?` (a string)).

### `customers.list`

`GET /contacts/v4/contacts` · [docs](https://dev.wix.com/docs/api-reference/crm/members-contacts/contacts/contacts/contact-v4/list-contacts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `paging.limit` | query | an integer | no | How many contacts a page holds, at most 1,000 (50 by default). |

Returns an object with `contacts` (a list, each an object with `id` (a string), `createdDate?` (a string), `updatedDate?` (a string), `primaryInfo?` (an object with `email?` (a string), `phone?` (a string)), `info?` (an object with `name?` (an object with `first?` (a string), `last?` (a string)))).

Paged (`offset`): a walk reads the records at `contacts`.

### `customers.get`

`GET /contacts/v4/contacts/{id}` · [docs](https://dev.wix.com/docs/api-reference/crm/members-contacts/contacts/contacts/contact-v4/get-contact)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `contact` (an object with `id` (a string), `createdDate?` (a string), `updatedDate?` (a string), `primaryInfo?` (an object with `email?` (a string), `phone?` (a string)), `info?` (an object with `name?` (an object with `first?` (a string), `last?` (a string)))).
