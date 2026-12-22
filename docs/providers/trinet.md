# TriNet

Generated from [`src/catalogue/trinet.ts`](../../src/catalogue/trinet.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.zenefits.com/reference/auth>
- Import: `import { trinet } from '0-integrations/catalogue/trinet'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.trinet.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.trinet` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://secure.trinet.com/oauth2/platform-authorize/`; the code is exchanged at `https://secure.trinet.com/oauth2/token/`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “Only a TriNet admin can connect.”

- Redirect URI: `<baseUrl>/callback/trinet`.
- Scopes: `platform`, `companies`, `people`, `people.status`, `people.work_email`, `departments`, `locations`, `time_off.vacation_requests`, `time_off.vacation_types`.
- Refresh: `https://secure.trinet.com/oauth2/token/`.
- Revoke: none declared.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.people.list(…)`

`GET /core/people` · [docs](<https://developers.zenefits.com/reference/people>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | `string` | no | `active`, `terminated`, `leave_of_absence`, `requested`, `setup` or `deleted`. |
| `first_name` | query | `string` | no |  |
| `last_name` | query | `string` | no |  |
| `limit` | query | `integer` | no | 20 by default, at most 100. |

Yields `{ id: string; first_name?: string; last_name?: string; preferred_name?: string; employee_number?: string; status?: string; type?: string; work_email?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.people.get(…)`

`GET /core/people/{id}` · [docs](<https://developers.zenefits.com/reference/people>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ data: { id: string; first_name?: string; last_name?: string; preferred_name?: string; employee_number?: string; status?: string; type?: string; work_email?: string } }` (or `null` on 404).

### `api.departments.list(…)`

`GET /core/departments` · [docs](<https://developers.zenefits.com/reference/department>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 20 by default, at most 100. |

Yields `{ id: string; name?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.locations.list(…)`

`GET /core/locations` · [docs](<https://developers.zenefits.com/reference/location>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 20 by default, at most 100. |

Yields `{ id: string; name?: string; city?: string; state?: string; country?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.vacationRequests.list(…)`

`GET /time_off/vacation_requests` · [docs](<https://developers.zenefits.com/reference/vacation-requests>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | `string` | no | `requested`, `approved`, `denied`, `cancelled` or `deleted`. |
| `person` | query | `string` | no | A person's id. |
| `start_date_after` | query | `string` | no | Starting on or after this date (YYYY-MM-DD). |
| `end_date_before` | query | `string` | no | Ending on or before this date (YYYY-MM-DD). |
| `limit` | query | `integer` | no | 20 by default, at most 100. |

Yields `{ id: string; status?: string; start_date?: string; end_date?: string; hours?: string; created_date?: string; approved_date?: string; person?: { url?: string } }`.

Paged (`nextUrl`), read with `for await`.

### `api.vacationRequests.get(…)`

`GET /time_off/vacation_requests/{id}` · [docs](<https://developers.zenefits.com/reference/vacation-requests>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ data: { id: string; status?: string; start_date?: string; end_date?: string; hours?: string; created_date?: string; approved_date?: string; person?: { url?: string } } }` (or `null` on 404).

### `api.vacationTypes.list(…)`

`GET /time_off/vacation_types` · [docs](<https://developers.zenefits.com/reference/vacation-types>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 20 by default, at most 100. |

Yields `{ id: string; name?: string; status?: string; counts_as?: string }`.

Paged (`nextUrl`), read with `for await`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `signature`.

Webhook endpoint: `<baseUrl>/webhooks/trinet`.
