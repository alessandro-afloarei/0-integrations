# Allegro

Generated from [`src/catalogue/allegro.ts`](../../src/catalogue/allegro.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.allegro.pl/tutorials/uwierzytelnianie-i-autoryzacja-zlq9e75GdIR>
- Import: `import { allegro } from '0-integrations/catalogue/allegro'`
- Categories: ecommerce
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.allegro.pl`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.allegro` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://allegro.pl/auth/oauth/authorize`; the code is exchanged at `https://allegro.pl/auth/oauth/token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “Sign in with the Allegro account that sells. The grant reads the account's profile (login, name, company, extra email addresses, ratings and their statistics); its offers with their events and listing statistics, promotions, offer bundles and forecast fees, and Allegro's product catalogue; and its orders and their event log, with buyers' names, emails, phone numbers, addresses and PESEL numbers, its transaction discount claims, and its shipments' details, protocols and labels. It changes nothing. A connection unused for 3 months ends.”

- Redirect URI: `<baseUrl>/callback/allegro`.
- Scopes: `allegro:api:profile:read`, `allegro:api:orders:read`, `allegro:api:sale:offers:read`.
- Refresh: `https://allegro.pl/auth/oauth/token`.
- Revoke: none declared.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.checkoutForms.list(…)`

`GET /order/checkout-forms` · [docs](<https://developer.allegro.pl/documentation#operation/getListOfOrdersUsingGET>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | How many orders a page holds, 1 to 100 (100 by default). |

Yields `{ id: string; status: string; buyer: { id: string }; fulfillment?: { status?: string }; summary: { totalToPay: { amount: string; currency: string } }; marketplace?: { id?: string }; updatedAt?: string }`.

Paged (`offset`), read with `for await`.

### `api.checkoutForms.get(…)`

`GET /order/checkout-forms/{id}` · [docs](<https://developer.allegro.pl/documentation#operation/getOrdersDetailsUsingGET>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; status: string; buyer: { id: string }; fulfillment?: { status?: string }; summary: { totalToPay: { amount: string; currency: string } }; marketplace?: { id?: string }; updatedAt?: string }`.

### `api.offers.list(…)`

`GET /sale/offers` · [docs](<https://developer.allegro.pl/documentation#operation/searchOffersUsingGET>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | How many offers a page holds, 1 to 1000 (20 by default). |

Yields `{ id: string; name?: string; category?: { id?: string }; sellingMode?: { format?: string; price?: { amount: string; currency: string } }; stock?: { available?: integer; sold?: integer }; publication?: { status?: string } }`.

Paged (`offset`), read with `for await`.
