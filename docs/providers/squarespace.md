# Squarespace

Generated from [`src/catalogue/squarespace.ts`](../../src/catalogue/squarespace.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `squarespace`, imported from `0-integrations/catalogue/squarespace`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.squarespace.com/commerce-apis/authentication-and-permissions
- Base URL: `https://api.squarespace.com`

## Sign-in

### OAuth 2

The person consents at `https://login.squarespace.com/api/1/login/oauth/provider/authorize`; the code is exchanged at `https://login.squarespace.com/api/1/login/oauth/provider/tokens`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Squarespace site, as a custom application on the Commerce Advanced plan; a Squarespace Extension, for sites on any plan, must connect with OAuth 2. Under Settings, Advanced, Developer API Keys, generate a key with Read Only on the Orders, Products and Contacts APIs. Orders Read Only also shows customers' names, emails and addresses; Contacts Read Only shows contact records, address books and marketing preferences. It is shown once and never expires while the site is active. |

Before consenting, the person reads: “Squarespace issues an app its OAuth client at once, in Demo Mode, and takes it live after reviewing the app. You pick one site on Squarespace's page, and the grant reaches that site alone: its public details (name, language, currency, time zone, location), its products, its orders and fulfilments, with each buyer's name, email, phone and billing and shipping addresses, and its contacts with their names, emails, phone numbers, address books and marketing preferences. The app can also create, change and delete webhook subscriptions with it, order notifications among them. You can revoke it in Squarespace.”

- Scopes asked: `website.products.read`, `website.orders.read`, `website.contacts.read`.
- Refresh: a grant with a refresh token is refreshed at `https://login.squarespace.com/api/1/login/oauth/provider/tokens`.
- Revoke: none declared.

```ts
import { squarespace } from '0-integrations/catalogue/squarespace';

// In integrations({ ... }):
entries: [squarespace],
oauth: { squarespace: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/squarespace; the person starts with a form posted to https://app.example.com/api/integrations/connect/squarespace.
const api = await app.open(squarespace, connectionId, owner);
const answer = await api?.products.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Squarespace site, as a custom application on the Commerce Advanced plan; a Squarespace Extension, for sites on any plan, must connect with OAuth 2. Under Settings, Advanced, Developer API Keys, generate a key with Read Only on the Orders, Products and Contacts APIs. Orders Read Only also shows customers' names, emails and addresses; Contacts Read Only shows contact records, address books and marketing preferences. It is shown once and never expires while the site is active. |

```ts
import { squarespace } from '0-integrations/catalogue/squarespace';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(squarespace, 'key')],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/squarespace.
const api = await app.open(squarespace, connectionId, owner);
const answer = await api?.products.list();
```

## Operations

A key ending in `?` may be missing or null.

### `products.list`

`GET /v2/commerce/products` · [docs](https://developers.squarespace.com/commerce-apis/retrieve-all-products)

Returns an object with `products?` (a list, each an object with `id` (a string), `type?` (a string), `name?` (a string), `storePageId?` (a string), `urlSlug?` (a string), `isVisible?` (a boolean), `createdOn?` (a string), `modifiedOn?` (a string)).

Paged (`cursor`): a walk reads the records at `products`.

### `products.get`

`GET /v2/commerce/products/{productIds}` · [docs](https://developers.squarespace.com/commerce-apis/retrieve-specific-products)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `productIds` | path | a string | yes | Up to 50 product ids, separated by commas. |

Returns an object with `products?` (a list, each an object with `id` (a string), `type?` (a string), `name?` (a string), `storePageId?` (a string), `urlSlug?` (a string), `isVisible?` (a boolean), `createdOn?` (a string), `modifiedOn?` (a string)).

### `orders.list`

`GET /1.0/commerce/orders` · [docs](https://developers.squarespace.com/commerce-apis/retrieve-all-orders)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customerId` | query | a string | no | Orders of this customer. |
| `modifiedAfter` | query | a string | no | Orders modified after this ISO 8601 UTC date and time (YYYY-MM-DDThh:mm:ss.sZ); required with `modifiedBefore`. |
| `modifiedBefore` | query | a string | no | Orders modified before this ISO 8601 UTC date and time (YYYY-MM-DDThh:mm:ss.sZ); required with `modifiedAfter`. |
| `fulfillmentStatus` | query | a string, one of `PENDING`, `FULFILLED`, `CANCELED` | no |  |
| `paymentStates` | query | a string | no | Comma-separated, of NOT_CHARGED, AUTHORIZED, PAID, REFUNDED, PENDING, FAILED, REFUND_PENDING, REFUND_FAILED and PARTIALLY_PAID; NOT_CHARGED, AUTHORIZED, PAID and REFUNDED by default. |

Returns an object with `result?` (a list, each an object with `id` (a string), `orderNumber?` (a string), `createdOn?` (a string), `modifiedOn?` (a string), `fulfillmentStatus?` (a string), `paymentState?` (a string), `grandTotal?` (an object with `currency?` (a string), `value?` (a number)), `customerId?` (a string)).

Paged (`cursor`): a walk reads the records at `result`.

### `orders.get`

`GET /1.0/commerce/orders/{id}` · [docs](https://developers.squarespace.com/commerce-apis/retrieve-all-orders)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `orderNumber?` (a string), `createdOn?` (a string), `modifiedOn?` (a string), `fulfillmentStatus?` (a string), `paymentState?` (a string), `grandTotal?` (an object with `currency?` (a string), `value?` (a number)), `customerId?` (a string).

### `customers.list`

`GET /v1/contacts` · [docs](https://developers.squarespace.com/commerce-apis/contacts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | an integer | no | How many contacts a page holds, 0 to 1000 (50 by default). |

Returns an object with `contacts?` (a list, each an object with `id` (a string), `firstName?` (a string), `lastName?` (a string), `primaryEmail?` (an object with `email?` (a string)), `defaultShippingAddress?` (an object with `address?` (an object with `line1?` (a string), `line2?` (a string), `city?` (a string), `region?` (a string), `postalCode?` (a string), `countryCode` (a string), `phoneNumber?` (a string))), `createdOn?` (a string)).

Paged (`cursor`): a walk reads the records at `contacts`.

### `customers.get`

`GET /v1/contacts/{contactId}` · [docs](https://developers.squarespace.com/commerce-apis/contacts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contactId` | path | a string | yes |  |

Returns an object with `contact` (an object with `id` (a string), `firstName?` (a string), `lastName?` (a string), `primaryEmail?` (an object with `email?` (a string)), `defaultShippingAddress?` (an object with `address?` (an object with `line1?` (a string), `line2?` (a string), `city?` (a string), `region?` (a string), `postalCode?` (a string), `countryCode` (a string), `phoneNumber?` (a string))), `createdOn?` (a string)).

## Webhook

HMAC-SHA256 of the raw body, hex, in the `squarespace-signature` header; the key is the secret's hex decoding.
Each delivery is deduped on `id`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/squarespace` once `webhooks: { secrets: { squarespace: secret } }` holds the secret.
