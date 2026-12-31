# Wix

Generated from [`src/catalogue/wix.ts`](../../src/catalogue/wix.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://dev.wix.com/docs/overview/auth-permissions/authentication-methods>
- Import: `import { wix } from '0-integrations/catalogue/wix'`
- Categories: ecommerce
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://www.wixapis.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `authorization` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `siteId` | Site ID | the user | In your site's dashboard address, the part after /dashboard/. |
| `apiKey` | API key | the user, secret | An account owner or co-owner creates it in the API Keys Manager. Give it this site alone and the permissions Read v3 catalog (PII), Read products in v3 catalog, Read Orders and Read Contacts: a key can reach every site of the account and do what its permissions allow. Read Orders also shows each order's buyer, with their email, and its billing, shipping and recipient details, the final recipient's address and contact details among them. Read Contacts reads every contact of the site whole (names, emails, phones, addresses, birthdates, companies, job titles, pictures, labels, custom fields, marketing subscription status and last activity), each contact's activity log, and contacts deleted in the last 90 days. It stays valid until you revoke it. A store still on Wix Stores' first catalog version cannot use the product reads. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.products.list(…)`

`POST /stores/v3/products/query` · [docs](<https://dev.wix.com/docs/api-reference/business-solutions/stores/catalog-v3/products-v3/query-products>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | body | `{ cursorPaging?: { limit?: integer } }` | no | cursorPaging.limit: how many records a page holds, at most 100. |

Yields `{ id: string; name?: string; slug?: string; visible?: boolean; visibleInPos?: boolean; createdDate?: string; updatedDate?: string }`.

Paged (`cursor`), read with `for await`.

### `api.products.get(…)`

`GET /stores/v3/products/{productId}` · [docs](<https://dev.wix.com/docs/api-reference/business-solutions/stores/catalog-v3/products-v3/get-product>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `productId` | path | `string` | yes |

Returns `{ product: { id: string; name?: string; slug?: string; visible?: boolean; visibleInPos?: boolean; createdDate?: string; updatedDate?: string } }`.

### `api.orders.search(…)`

`POST /ecom/v1/orders/search` · [docs](<https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/orders/search-orders>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `search` | body | `{ cursorPaging?: { limit?: integer } }` | no | cursorPaging.limit: how many records a page holds, at most 100. |

Yields `{ id: string; status?: string; paymentStatus?: string; currency?: string; priceSummary?: { total?: { amount?: string } }; createdDate?: string; updatedDate?: string }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `search`, sent as `{"filter":{"updatedDate":{"$gte":"{since}"}}}`.

### `api.orders.get(…)`

`GET /ecom/v1/orders/{id}` · [docs](<https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/orders/get-order>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ order: { id: string; status?: string; paymentStatus?: string; currency?: string; priceSummary?: { total?: { amount?: string } }; createdDate?: string; updatedDate?: string } }`.

### `api.customers.list(…)`

`GET /contacts/v4/contacts` · [docs](<https://dev.wix.com/docs/api-reference/crm/members-contacts/contacts/contacts/contact-v4/list-contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `paging.limit` | query | `integer` | no | How many contacts a page holds, at most 1,000 (50 by default). |

Yields `{ id: string; createdDate?: string; updatedDate?: string; primaryInfo?: { email?: string; phone?: string }; info?: { name?: { first?: string; last?: string } } }`.

Paged (`offset`), read with `for await`.

### `api.customers.get(…)`

`GET /contacts/v4/contacts/{id}` · [docs](<https://dev.wix.com/docs/api-reference/crm/members-contacts/contacts/contacts/contact-v4/get-contact>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ contact: { id: string; createdDate?: string; updatedDate?: string; primaryInfo?: { email?: string; phone?: string }; info?: { name?: { first?: string; last?: string } } } }`.

## Webhook

JWT (RS256): raw body is the signed JWT; secret is SPKI PEM public key.

Webhook endpoint: `<baseUrl>/webhooks/wix`.
