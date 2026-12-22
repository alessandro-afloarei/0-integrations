# Mercado Libre

Generated from [`src/catalogue/mercadolibre.ts`](../../src/catalogue/mercadolibre.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.mercadolibre.com.ar/en_us/authentication-and-authorization>
- Import: `import { mercadolibre } from '0-integrations/catalogue/mercadolibre'`
- Categories: ecommerce
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.mercadolibre.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.mercadolibre` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://{authHost}/authorization`; the code is exchanged at `https://api.mercadolibre.com/oauth/token`; the access token is sent as a Bearer token in `authorization`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `authHost` | Country | the user | `auth.mercadolibre.com.ar` | `auth.mercadolibre.com.ar`, `auth.mercadolivre.com.br`, `auth.mercadolibre.com.uy` | Where the seller sells: Argentina (auth.mercadolibre.com.ar), Brazil (auth.mercadolivre.com.br) or Uruguay (auth.mercadolibre.com.uy). A seller in another country cannot connect yet. |

Before consenting, the user reads: “Sign in with the seller's main Mercado Libre account: an operator or collaborator account is refused. The grant has the scopes the app was registered with. Read lets the app use every GET the API offers for the seller's account, such as its orders with buyers' names, emails and phone numbers, and its listings; offline access keeps it connected. An app also registered with write can use every PUT, POST and DELETE the API offers a seller, such as listing, changing and closing items, leaving feedback on orders and blocking buyers. A connection unused for 4 months ends.”

- Redirect URI: `<baseUrl>/callback/mercadolibre`.
- Scopes: none.
- Refresh: `https://api.mercadolibre.com/oauth/token`.
- Revoke: none declared.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.orders.search(…)`

`GET /orders/search` · [docs](<https://developers.mercadolibre.com.ar/en_us/manage-sales>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `seller` | query | `integer` | yes | The seller's user id: the connection's account id. |

Returns `{ results: { id: integer; status?: string; date_created?: string; date_closed?: string; date_last_updated?: string; total_amount?: number; currency_id?: string }[] }`.

### `api.orders.get(…)`

`GET /orders/{id}` · [docs](<https://developers.mercadolibre.com.ar/en_us/manage-sales>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `integer` | yes |

Returns `{ id: integer; status?: string; date_created?: string; date_closed?: string; date_last_updated?: string; total_amount?: number; currency_id?: string }`.

### `api.items.search(…)`

`GET /users/{user_id}/items/search` · [docs](<https://developers.mercadolibre.com.ar/en_us/items-and-searches>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `user_id` | path | `integer` | yes | The seller's user id: the connection's account id. |
| `limit` | query | `integer` | no | How many ids a page holds, at most 100 (50 by default). |

Yields `string`.

Paged (`offset`), read with `for await`.

### `api.items.get(…)`

`GET /items/{id}` · [docs](<https://developers.mercadolibre.com.ar/en_us/list-products>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; title?: string; seller_id?: integer; category_id?: string; price?: number; currency_id?: string; available_quantity?: integer; last_updated?: string }`.
