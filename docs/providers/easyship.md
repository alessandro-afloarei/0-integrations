# Easyship

Generated from [`src/catalogue/easyship.ts`](../../src/catalogue/easyship.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.easyship.com/docs/how-to-authorize-easyship-user>
- Import: `import { easyship } from '0-integrations/catalogue/easyship'`
- Categories: ecommerce
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://public-api.easyship.com/2024-09`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.easyship` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://auth.easyship.com/oauth2/authorize`; the code is exchanged at `https://api.easyship.com/oauth2/token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “Easyship gives an app its OAuth client only through its representative, as a partner app with its own scopes. You may be asked to create an Easyship account. The app reads your shipments, with their sender, return and destination addresses and contacts, label documents and tracking page links, and your couriers; read scopes reach only GET endpoints, which Easyship says do not create or modify data.”

- Redirect URI: `<baseUrl>/callback/easyship`.
- Scopes: `public.shipment:read`, `public.courier:read`.
- Refresh: `https://api.easyship.com/oauth2/token`.
- Revoke: client-authenticated `POST https://api.easyship.com/oauth2/revoke` with access token (`{clientId}` is the OAuth client id).

### Key

Use `signInWith(easyship, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiToken` | API access token | the user, secret | For your own Easyship account: Easyship's terms bar sharing account access with a third party, and an app many accounts use connects with OAuth 2, the first way to connect, as a partner app. Create an API connection under APIs \& Webhooks on API version 2024-09 and select only public.shipment:read and public.courier:read: read scopes reach only GET endpoints, which Easyship says do not create or modify data. Easyship controls some of a connection's scopes, so check what the token reaches under its access token. A write scope lets it create, modify or destroy data: public.label:write confirms shipments and generates labels charged to your account balance, public.pickup:write schedules and cancels pickups. A connection on version 2023-01 or older has scopes that each read and write. Use the production token (prod\_): a sandbox token (sand\_) cannot connect. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.shipments.list(…)`

`GET /shipments` · [docs](<https://developers.easyship.com/reference/shipments_index>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `shipment_state` | query | `string` (`created`, `cancelled`) | no |  |
| `platform_order_number` | query | `string` | no |  |
| `created_at_from` | query | `string` | no | Created since this ISO 8601 date. |
| `created_at_to` | query | `string` | no | Created before this ISO 8601 date. |
| `updated_at_from` | query | `string` | no |  |
| `updated_at_to` | query | `string` | no |  |
| `per_page` | query | `integer` | no | 20 by default. |

Yields `{ easyship_shipment_id: string; shipment_state?: string; label_state?: string; delivery_state?: string; pickup_state?: string; courier_service?: { id?: string; name?: string }; created_at?: string; updated_at?: string }`.

Paged (`cursor`), read with `for await`.

### `api.shipments.get(…)`

`GET /shipments/{easyship_shipment_id}` · [docs](<https://developers.easyship.com/reference/shipments_show>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `easyship_shipment_id` | path | `string` | yes |

Returns `{ shipment: { easyship_shipment_id: string; shipment_state?: string; label_state?: string; delivery_state?: string; pickup_state?: string; courier_service?: { id?: string; name?: string }; created_at?: string; updated_at?: string } }` (or `null` on 404).

### `api.couriers.list(…)`

`GET /couriers` · [docs](<https://developers.easyship.com/reference/couriers_index>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | 20 by default. |

Yields `{ id: string; umbrella_name?: string; nickname?: string; state?: string; easyship_courier?: boolean; created_at?: string }`.

Paged (`cursor`), read with `for await`.
