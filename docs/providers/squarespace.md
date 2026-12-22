# Squarespace

Generated from [`src/catalogue/squarespace.ts`](../../src/catalogue/squarespace.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.squarespace.com/commerce-apis/authentication-and-permissions>
- Import: `import { squarespace } from '0-integrations/catalogue/squarespace'`
- Categories: ecommerce
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.squarespace.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.squarespace` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://login.squarespace.com/api/1/login/oauth/provider/authorize`; the code is exchanged at `https://login.squarespace.com/api/1/login/oauth/provider/tokens`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “Squarespace issues an app its OAuth client at once, in Demo Mode, and takes it live after reviewing the app. You pick one site on Squarespace's page, and the grant reaches that site alone: its public details (name, language, currency, time zone, location), its products, its orders and fulfilments, with each buyer's name, email, phone and billing and shipping addresses, and its contacts with their names, emails, phone numbers, address books and marketing preferences. The app can also create, change and delete webhook subscriptions with it, order notifications among them. You can revoke it in Squarespace.”

- Redirect URI: `<baseUrl>/callback/squarespace`.
- Scopes: `website.products.read`, `website.orders.read`, `website.contacts.read`.
- Refresh: `https://login.squarespace.com/api/1/login/oauth/provider/tokens`.
- Revoke: none declared.

### Key

Use `signInWith(squarespace, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | For your own Squarespace site, as a custom application on the Commerce Advanced plan; a Squarespace Extension, for sites on any plan, must connect with OAuth 2. Under Settings, Advanced, Developer API Keys, generate a key with Read Only on the Orders, Products and Contacts APIs. Orders Read Only also shows customers' names, emails and addresses; Contacts Read Only shows contact records, address books and marketing preferences. It is shown once and never expires while the site is active. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.products.list(…)`

`GET /v2/commerce/products` · [docs](<https://developers.squarespace.com/commerce-apis/retrieve-all-products>)

Yields `{ id: string; type?: string; name?: string; storePageId?: string; urlSlug?: string; isVisible?: boolean; createdOn?: string; modifiedOn?: string }`.

Paged (`cursor`), read with `for await`.

### `api.products.get(…)`

`GET /v2/commerce/products/{productIds}` · [docs](<https://developers.squarespace.com/commerce-apis/retrieve-specific-products>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `productIds` | path | `string` | yes | Up to 50 product ids, separated by commas. |

Returns `{ products?: { id: string; type?: string; name?: string; storePageId?: string; urlSlug?: string; isVisible?: boolean; createdOn?: string; modifiedOn?: string }[] }`.

### `api.orders.list(…)`

`GET /1.0/commerce/orders` · [docs](<https://developers.squarespace.com/commerce-apis/retrieve-all-orders>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customerId` | query, first page only | `string` | no | Orders of this customer. |
| `modifiedAfter` | query, first page only | `string` | no | Orders modified after this ISO 8601 UTC date and time (YYYY-MM-DDThh:mm:ss.sZ); required with `modifiedBefore`. |
| `modifiedBefore` | query, first page only | `string` | no | Orders modified before this ISO 8601 UTC date and time (YYYY-MM-DDThh:mm:ss.sZ); required with `modifiedAfter`. |
| `fulfillmentStatus` | query, first page only | `string` (`PENDING`, `FULFILLED`, `CANCELED`) | no |  |
| `paymentStates` | query, first page only | `string` | no | Comma-separated, of NOT\_CHARGED, AUTHORIZED, PAID, REFUNDED, PENDING, FAILED, REFUND\_PENDING, REFUND\_FAILED and PARTIALLY\_PAID; NOT\_CHARGED, AUTHORIZED, PAID and REFUNDED by default. |

Yields `{ id: string; orderNumber?: string; createdOn?: string; modifiedOn?: string; fulfillmentStatus?: string; paymentState?: string; grandTotal?: { currency?: string; value?: number }; customerId?: string }`.

Paged (`cursor`), read with `for await`.

### `api.orders.get(…)`

`GET /1.0/commerce/orders/{id}` · [docs](<https://developers.squarespace.com/commerce-apis/retrieve-all-orders>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; orderNumber?: string; createdOn?: string; modifiedOn?: string; fulfillmentStatus?: string; paymentState?: string; grandTotal?: { currency?: string; value?: number }; customerId?: string }`.

### `api.customers.list(…)`

`GET /v1/contacts` · [docs](<https://developers.squarespace.com/commerce-apis/contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | `integer` | no | How many contacts a page holds, 0 to 1000 (50 by default). |

Yields `{ id: string; firstName?: string; lastName?: string; primaryEmail?: { email?: string }; defaultShippingAddress?: { address?: { line1?: string; line2?: string; city?: string; region?: string; postalCode?: string; countryCode: string; phoneNumber?: string } }; createdOn?: string }`.

Paged (`cursor`), read with `for await`.

### `api.customers.get(…)`

`GET /v1/contacts/{contactId}` · [docs](<https://developers.squarespace.com/commerce-apis/contacts>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `contactId` | path | `string` | yes |

Returns `{ contact: { id: string; firstName?: string; lastName?: string; primaryEmail?: { email?: string }; defaultShippingAddress?: { address?: { line1?: string; line2?: string; city?: string; region?: string; postalCode?: string; countryCode: string; phoneNumber?: string } }; createdOn?: string } }`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `squarespace-signature` (secret hex-decoded).
Deduped on body `id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/squarespace`.
