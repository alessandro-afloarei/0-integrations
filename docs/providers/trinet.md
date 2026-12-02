# TriNet

Generated from [`src/catalogue/trinet.ts`](../../src/catalogue/trinet.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.zenefits.com/reference/auth>
- Id: `trinet`, imported from `0-integrations/catalogue/trinet`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.trinet.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.trinet` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://secure.trinet.com/oauth2/platform-authorize/`; the code is exchanged at `https://secure.trinet.com/oauth2/token/`; the access token is sent on every call as a Bearer token in `authorization`.

Before consenting, the person reads: “Only a TriNet admin can connect.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/trinet`.
- Scopes asked: `platform`, `companies`, `people`, `people.status`, `people.work_email`, `departments`, `locations`, `time_off.vacation_requests`, `time_off.vacation_types`.
- Refresh: a grant with a refresh token is refreshed at `https://secure.trinet.com/oauth2/token/`.
- Revoke: none declared.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.people.list(…)`

`GET /core/people` · [docs](<https://developers.zenefits.com/reference/people>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | a string | no | `active`, `terminated`, `leave_of_absence`, `requested`, `setup` or `deleted`. |
| `first_name` | query | a string | no |  |
| `last_name` | query | a string | no |  |
| `limit` | query | an integer | no | 20 by default, at most 100. |

Yields each record: an object with `id` (a string), `first_name?` (a string), `last_name?` (a string), `preferred_name?` (a string), `employee_number?` (a string), `status?` (a string), `type?` (a string), `work_email?` (a string).

Paged (`nextUrl`), read with `for await`.

### `api.people.get(…)`

`GET /core/people/{id}` · [docs](<https://developers.zenefits.com/reference/people>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `first_name?` (a string), `last_name?` (a string), `preferred_name?` (a string), `employee_number?` (a string), `status?` (a string), `type?` (a string), `work_email?` (a string)), or `null` when it is not found.

### `api.departments.list(…)`

`GET /core/departments` · [docs](<https://developers.zenefits.com/reference/department>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 20 by default, at most 100. |

Yields each record: an object with `id` (a string), `name?` (a string).

Paged (`nextUrl`), read with `for await`.

### `api.locations.list(…)`

`GET /core/locations` · [docs](<https://developers.zenefits.com/reference/location>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 20 by default, at most 100. |

Yields each record: an object with `id` (a string), `name?` (a string), `city?` (a string), `state?` (a string), `country?` (a string).

Paged (`nextUrl`), read with `for await`.

### `api.vacationRequests.list(…)`

`GET /time_off/vacation_requests` · [docs](<https://developers.zenefits.com/reference/vacation-requests>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | a string | no | `requested`, `approved`, `denied`, `cancelled` or `deleted`. |
| `person` | query | a string | no | A person's id. |
| `start_date_after` | query | a string | no | Starting on or after this date (YYYY-MM-DD). |
| `end_date_before` | query | a string | no | Ending on or before this date (YYYY-MM-DD). |
| `limit` | query | an integer | no | 20 by default, at most 100. |

Yields each record: an object with `id` (a string), `status?` (a string), `start_date?` (a string), `end_date?` (a string), `hours?` (a string), `created_date?` (a string), `approved_date?` (a string), `person?` (an object with `url?` (a string)).

Paged (`nextUrl`), read with `for await`.

### `api.vacationRequests.get(…)`

`GET /time_off/vacation_requests/{id}` · [docs](<https://developers.zenefits.com/reference/vacation-requests>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `status?` (a string), `start_date?` (a string), `end_date?` (a string), `hours?` (a string), `created_date?` (a string), `approved_date?` (a string), `person?` (an object with `url?` (a string))), or `null` when it is not found.

### `api.vacationTypes.list(…)`

`GET /time_off/vacation_types` · [docs](<https://developers.zenefits.com/reference/vacation-types>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 20 by default, at most 100. |

Yields each record: an object with `id` (a string), `name?` (a string), `status?` (a string), `counts_as?` (a string).

Paged (`nextUrl`), read with `for await`.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `signature` header.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/trinet`.
