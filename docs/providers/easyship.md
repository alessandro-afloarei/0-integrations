# Easyship

Generated from [`src/catalogue/easyship.ts`](../../src/catalogue/easyship.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.easyship.com/docs/how-to-authorize-easyship-user>
- Id: `easyship`, imported from `0-integrations/catalogue/easyship`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://public-api.easyship.com/2024-09`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.easyship` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://auth.easyship.com/oauth2/authorize`; the code is exchanged at `https://api.easyship.com/oauth2/token`; the access token is sent on every call as a Bearer token in `authorization`.

Before consenting, the person reads: “Easyship gives an app its OAuth client only through its representative, as a partner app with its own scopes. You may be asked to create an Easyship account. The app reads your shipments, with their sender, return and destination addresses and contacts, label documents and tracking page links, and your couriers; read scopes reach only GET endpoints, which Easyship says do not create or modify data.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/easyship`.
- Scopes asked: `public.shipment:read`, `public.courier:read`.
- Refresh: a grant with a refresh token is refreshed at `https://api.easyship.com/oauth2/token`.
- Revoke: a request the app's OAuth client signs, `POST https://api.easyship.com/oauth2/revoke`, with the access token; `{clientId}` is the app's OAuth client id.

### Key

Offered in place of the first sign-in by `signInWith(easyship, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API access token | the person, secret |  |  | For your own Easyship account: Easyship's terms bar sharing account access with a third party, and an app many accounts use connects with OAuth 2, the first way to connect, as a partner app. Create an API connection under APIs \& Webhooks on API version 2024-09 and select only public.shipment:read and public.courier:read: read scopes reach only GET endpoints, which Easyship says do not create or modify data. Easyship controls some of a connection's scopes, so check what the token reaches under its access token. A write scope lets it create, modify or destroy data: public.label:write confirms shipments and generates labels charged to your account balance, public.pickup:write schedules and cancels pickups. A connection on version 2023-01 or older has scopes that each read and write. Use the production token (prod\_): a sandbox token (sand\_) cannot connect. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.shipments.list(…)`

`GET /shipments` · [docs](<https://developers.easyship.com/reference/shipments_index>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `shipment_state` | query | a string, one of `created`, `cancelled` | no |  |
| `platform_order_number` | query | a string | no |  |
| `created_at_from` | query | a string | no | Created since this ISO 8601 date. |
| `created_at_to` | query | a string | no | Created before this ISO 8601 date. |
| `updated_at_from` | query | a string | no |  |
| `updated_at_to` | query | a string | no |  |
| `per_page` | query | an integer | no | 20 by default. |

Yields each record: an object with `easyship_shipment_id` (a string), `shipment_state?` (a string), `label_state?` (a string), `delivery_state?` (a string), `pickup_state?` (a string), `courier_service?` (an object with `id?` (a string), `name?` (a string)), `created_at?` (a string), `updated_at?` (a string).

Paged (`cursor`), read with `for await`.

### `api.shipments.get(…)`

`GET /shipments/{easyship_shipment_id}` · [docs](<https://developers.easyship.com/reference/shipments_show>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `easyship_shipment_id` | path | a string | yes |  |

Returns an object with `shipment` (an object with `easyship_shipment_id` (a string), `shipment_state?` (a string), `label_state?` (a string), `delivery_state?` (a string), `pickup_state?` (a string), `courier_service?` (an object with `id?` (a string), `name?` (a string)), `created_at?` (a string), `updated_at?` (a string)), or `null` when it is not found.

### `api.couriers.list(…)`

`GET /couriers` · [docs](<https://developers.easyship.com/reference/couriers_index>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 20 by default. |

Yields each record: an object with `id` (a string), `umbrella_name?` (a string), `nickname?` (a string), `state?` (a string), `easyship_courier?` (a boolean), `created_at?` (a string).

Paged (`cursor`), read with `for await`.
