# PagerDuty

Generated from [`src/catalogue/pagerduty.ts`](../../src/catalogue/pagerduty.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.pagerduty.com/developer/authentication>
- Import: `import { pagerduty } from '0-integrations/catalogue/pagerduty'`
- Categories: monitoring
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.pagerduty.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.pagerduty` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://identity.pagerduty.com/oauth/authorize`; the code is exchanged at `https://identity.pagerduty.com/oauth/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/pagerduty`.
- Scopes: `write` (all required).
- Refresh: `https://identity.pagerduty.com/oauth/token`.
- Revoke: none declared.

### Key

Use `signInWith(pagerduty, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call in the `authorization` header as `Token token={token}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiToken` | API token | the user, secret | For your own PagerDuty account: an account API token with full access (a read-only one cannot create or update incidents; only account admins make one) or a user API token. An app for other people connects with the OAuth 2 sign-in. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.incidents.list(…)`

`GET /incidents` · [docs](<https://docs.pagerduty.com/developer/api/reference/rest/incidents/list-incidents>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `service_ids[]` | query | `string` | no |  |
| `limit` | query | `integer` | no | Results per page, at most 100. |

Yields `{ id: string; title?: string; status?: string; html_url?: string; created_at?: string; updated_at?: string; service?: { id?: string } }`.

Paged (`offset`), read with `for await`.

### `api.incidents.get(…)`

`GET /incidents/{id}` · [docs](<https://docs.pagerduty.com/developer/api/reference/rest/incidents/get-incident>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ incident: { id: string; title?: string; status?: string; html_url?: string; created_at?: string; updated_at?: string; service?: { id?: string } } }` (or `null` on 404).

### `api.incidents.create(…)`

`POST /incidents` · [docs](<https://docs.pagerduty.com/developer/api/reference/rest/incidents/create-incident>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `from` | header | `string` | yes | The email address of a valid user associated with the account making the request. |
| `incident` | body | `{ type: string; title: string; service: { id: string; type: string } }` | yes | `type` is `incident`, `service.type` is `service_reference`. |

Returns `{ incident: { id: string; title?: string; status?: string; html_url?: string; created_at?: string; updated_at?: string; service?: { id?: string } } }`.

### `api.incidents.update(…)`

`PUT /incidents/{id}` · [docs](<https://docs.pagerduty.com/developer/api/reference/rest/incidents/update-incident>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes |  |
| `from` | header | `string` | yes | The email address of a valid user associated with the account making the request. |
| `incident` | body | `{ type: string; status?: string; title?: string; service?: { id: string; type: string } }` | yes | `type` is `incident` or `incident_reference`; `status` is `triggered`, `acknowledged` or `resolved`; `service.type` is `service_reference`. |

Returns `{ incident: { id: string; title?: string; status?: string; html_url?: string; created_at?: string; updated_at?: string; service?: { id?: string } } }`.

### `api.services.list(…)`

`GET /services` · [docs](<https://docs.pagerduty.com/developer/api/reference/rest/services/list-services>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | Results per page, at most 100. |

Yields `{ id: string; name?: string; status?: string; html_url?: string; created_at?: string }`.

Paged (`offset`), read with `for await`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-pagerduty-signature`, any `v1` piece.
Deduped on body `event.id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/pagerduty`.
