# Mercado Libre

Generated from [`src/catalogue/mercadolibre.ts`](../../src/catalogue/mercadolibre.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.mercadolibre.com.ar/en_us/authentication-and-authorization>
- Id: `mercadolibre`, imported from `0-integrations/catalogue/mercadolibre`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.mercadolibre.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.mercadolibre` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://{authHost}/authorization`; the code is exchanged at `https://api.mercadolibre.com/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `authHost` | Country | the person | `auth.mercadolibre.com.ar` | `auth.mercadolibre.com.ar`, `auth.mercadolivre.com.br`, `auth.mercadolibre.com.uy` | Where the seller sells: Argentina (auth.mercadolibre.com.ar), Brazil (auth.mercadolivre.com.br) or Uruguay (auth.mercadolibre.com.uy). A seller in another country cannot connect yet. |

Before consenting, the person reads: “Sign in with the seller's main Mercado Libre account: an operator or collaborator account is refused. The grant has the scopes the app was registered with. Read lets the app use every GET the API offers for the seller's account, such as its orders with buyers' names, emails and phone numbers, and its listings; offline access keeps it connected. An app also registered with write can use every PUT, POST and DELETE the API offers a seller, such as listing, changing and closing items, leaving feedback on orders and blocking buyers. A connection unused for 4 months ends.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/mercadolibre`.
- Scopes asked: none.
- Refresh: a grant with a refresh token is refreshed at `https://api.mercadolibre.com/oauth/token`.
- Revoke: none declared.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.orders.search(…)`

`GET /orders/search` · [docs](<https://developers.mercadolibre.com.ar/en_us/manage-sales>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `seller` | query | an integer | yes | The seller's user id: the connection's account id. |

Returns an object with `results` (a list, each an object with `id` (an integer), `status?` (a string), `date_created?` (a string), `date_closed?` (a string), `date_last_updated?` (a string), `total_amount?` (a number), `currency_id?` (a string)).

### `api.orders.get(…)`

`GET /orders/{id}` · [docs](<https://developers.mercadolibre.com.ar/en_us/manage-sales>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `status?` (a string), `date_created?` (a string), `date_closed?` (a string), `date_last_updated?` (a string), `total_amount?` (a number), `currency_id?` (a string).

### `api.items.search(…)`

`GET /users/{user_id}/items/search` · [docs](<https://developers.mercadolibre.com.ar/en_us/items-and-searches>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `user_id` | path | an integer | yes | The seller's user id: the connection's account id. |
| `limit` | query | an integer | no | How many ids a page holds, at most 100 (50 by default). |

Yields each record: a string.

Paged (`offset`), read with `for await`.

### `api.items.get(…)`

`GET /items/{id}` · [docs](<https://developers.mercadolibre.com.ar/en_us/list-products>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `title?` (a string), `seller_id?` (an integer), `category_id?` (a string), `price?` (a number), `currency_id?` (a string), `available_quantity?` (an integer), `last_updated?` (a string).
