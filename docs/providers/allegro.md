# Allegro

Generated from [`src/catalogue/allegro.ts`](../../src/catalogue/allegro.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `allegro`, imported from `0-integrations/catalogue/allegro`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.allegro.pl/tutorials/uwierzytelnianie-i-autoryzacja-zlq9e75GdIR
- Base URL: `https://api.allegro.pl`

## Sign-in

### OAuth 2

The person consents at `https://allegro.pl/auth/oauth/authorize`; the code is exchanged at `https://allegro.pl/auth/oauth/token`.

Before consenting, the person reads: “Sign in with the Allegro account that sells. The grant reads the account's profile (login, name, company, extra email addresses, ratings and their statistics); its offers with their events and listing statistics, promotions, offer bundles and forecast fees, and Allegro's product catalogue; and its orders and their event log, with buyers' names, emails, phone numbers, addresses and PESEL numbers, its transaction discount claims, and its shipments' details, protocols and labels. It changes nothing. A connection unused for 3 months ends.”

- Scopes asked: `allegro:api:profile:read`, `allegro:api:orders:read`, `allegro:api:sale:offers:read`.
- Refresh: a grant with a refresh token is refreshed at `https://allegro.pl/auth/oauth/token`.
- Revoke: none declared.

```ts
import { allegro } from '0-integrations/catalogue/allegro';

// In integrations({ ... }):
entries: [allegro],
oauth: { allegro: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/allegro; the person starts with a form posted to https://app.example.com/api/integrations/connect/allegro.
const api = await app.open(allegro, connectionId, owner);
const answer = await api?.checkoutForms.list();
```

## Operations

A key ending in `?` may be missing or null.

### `checkoutForms.list`

`GET /order/checkout-forms` · [docs](https://developer.allegro.pl/documentation#operation/getListOfOrdersUsingGET)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many orders a page holds, 1 to 100 (100 by default). |

Returns an object with `checkoutForms` (a list, each an object with `id` (a string), `status` (a string), `buyer` (an object with `id` (a string)), `fulfillment?` (an object with `status?` (a string)), `summary` (an object with `totalToPay` (an object with `amount` (a string), `currency` (a string))), `marketplace?` (an object with `id?` (a string)), `updatedAt?` (a string)).

Paged (`offset`): a walk reads the records at `checkoutForms`.

### `checkoutForms.get`

`GET /order/checkout-forms/{id}` · [docs](https://developer.allegro.pl/documentation#operation/getOrdersDetailsUsingGET)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `status` (a string), `buyer` (an object with `id` (a string)), `fulfillment?` (an object with `status?` (a string)), `summary` (an object with `totalToPay` (an object with `amount` (a string), `currency` (a string))), `marketplace?` (an object with `id?` (a string)), `updatedAt?` (a string).

### `offers.list`

`GET /sale/offers` · [docs](https://developer.allegro.pl/documentation#operation/searchOffersUsingGET)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many offers a page holds, 1 to 1000 (20 by default). |

Returns an object with `offers` (a list, each an object with `id` (a string), `name?` (a string), `category?` (an object with `id?` (a string)), `sellingMode?` (an object with `format?` (a string), `price?` (an object with `amount` (a string), `currency` (a string))), `stock?` (an object with `available?` (an integer), `sold?` (an integer)), `publication?` (an object with `status?` (a string))).

Paged (`offset`): a walk reads the records at `offers`.
