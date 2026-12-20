# Personio

Generated from [`src/catalogue/personio.ts`](../../src/catalogue/personio.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.personio.de/reference/post_v2-auth-token>
- Import: `import { personio } from '0-integrations/catalogue/personio'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.personio.de/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Token

Credentials are posted to `https://api.personio.de/v2/auth/token` for a short-lived token, sent as a Bearer token in `authorization` and renewed on expiry or 401; nothing is revoked.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `clientId` | Client ID | the user |  |
| `clientSecret` | Client secret | the user, secret | From a dedicated credential: Create custom integration under Marketplace, Connected integrations. Give it read access to persons, absences, org units and workplaces, and whitelist only the readable employee attributes you need. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.persons.list(…)`

`GET /persons` · [docs](<https://developer.personio.de/reference/get_v2-persons>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | `string` | no |  |
| `status` | query | `string` (`ACTIVE`, `INACTIVE`) | no | ACTIVE includes leave and onboarding. |
| `limit` | query | `integer` | no | 1 to 50, 10 by default. |

Yields `{ id: string; email?: string; first_name?: string; last_name?: string; preferred_name?: string; status?: string; created_at?: string; updated_at?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.persons.get(…)`

`GET /persons/{id}` · [docs](<https://developer.personio.de/reference/get_v2-persons-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; email?: string; first_name?: string; last_name?: string; preferred_name?: string; status?: string; created_at?: string; updated_at?: string }` (or `null` on 404).

### `api.orgUnits.list(…)`

`GET /org-units` · [docs](<https://developer.personio.de/reference/listorgunits>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `type` | query | `string` | yes | `team` or `department`. |
| `limit` | query | `integer` | no | 1 to 100, 20 by default. |

Yields `{ id: string; type: string; name: string; create_time: string; abbreviation?: string; parent_id?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.workplaces.list(…)`

`GET /workplaces` · [docs](<https://developer.personio.de/reference/listworkplaces>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | query | `string` | no |  |
| `limit` | query | `integer` | no | 1 to 100, 50 by default. |

Yields `{ id: string; name: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.absencePeriods.list(…)`

`GET /absence-periods` · [docs](<https://developer.personio.de/reference/get_v2-absence-periods>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `person.id` | query | `string` | no | One person's id. |
| `absence_type.id` | query | `string` | no |  |
| `starts_from.date_time.gte` | query | `string` | no | Periods starting from this date-time. |
| `limit` | query | `integer` | no | 100 at most and by default. |

Yields `{ id: string; person?: { id?: string }; starts_from?: { date_time?: string }; ends_at?: { date_time?: string }; absence_type?: { id?: string }; approval?: { status?: string }; created_at?: string; updated_at?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.absencePeriods.get(…)`

`GET /absence-periods/{id}` · [docs](<https://developer.personio.de/reference/get_v2-absence-periods-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; person?: { id?: string }; starts_from?: { date_time?: string }; ends_at?: { date_time?: string }; absence_type?: { id?: string }; approval?: { status?: string }; created_at?: string; updated_at?: string }` (or `null` on 404).

### `api.absenceTypes.list(…)`

`GET /absence-types` · [docs](<https://developer.personio.de/reference/get_v2-absence-types>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 100 at most and by default. |

Yields `{ id: string; name?: string; category?: string; unit?: string }`.

Paged (`nextUrl`), read with `for await`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}` (hex) in `x-personio-webhook-signature`, any `,`-separated piece.
Timestamp in `x-personio-webhook-timestamp` (checked for age).

Webhook endpoint: `<baseUrl>/webhooks/personio`.
