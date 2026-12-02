# TriNet

Generated from [`src/catalogue/trinet.ts`](../../src/catalogue/trinet.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `trinet`, imported from `0-integrations/catalogue/trinet`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.zenefits.com/reference/auth
- Base URL: `https://api.trinet.com`

## Sign-in

### OAuth 2

The person consents at `https://secure.trinet.com/oauth2/platform-authorize/`; the code is exchanged at `https://secure.trinet.com/oauth2/token/`.

Before consenting, the person reads: “Only a TriNet admin can connect.”

- Scopes asked: `platform`, `companies`, `people`, `people.status`, `people.work_email`, `departments`, `locations`, `time_off.vacation_requests`, `time_off.vacation_types`.
- Refresh: a grant with a refresh token is refreshed at `https://secure.trinet.com/oauth2/token/`.
- Revoke: none declared.

```ts
import { trinet } from '0-integrations/catalogue/trinet';

// In integrations({ ... }):
entries: [trinet],
oauth: { trinet: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/trinet; the person starts with a form posted to https://app.example.com/api/integrations/connect/trinet.
const api = await app.open(trinet, connectionId, owner);
const answer = await api?.people.list();
```

## Operations

A key ending in `?` may be missing or null.

### `people.list`

`GET /core/people` · [docs](https://developers.zenefits.com/reference/people)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | a string | no | `active`, `terminated`, `leave_of_absence`, `requested`, `setup` or `deleted`. |
| `first_name` | query | a string | no |  |
| `last_name` | query | a string | no |  |
| `limit` | query | an integer | no | 20 by default, at most 100. |

Returns an object with `data` (an object with `data` (a list, each an object with `id` (a string), `first_name?` (a string), `last_name?` (a string), `preferred_name?` (a string), `employee_number?` (a string), `status?` (a string), `type?` (a string), `work_email?` (a string))).

Paged (`nextUrl`): a walk reads the records at `data.data`.

### `people.get`

`GET /core/people/{id}` · [docs](https://developers.zenefits.com/reference/people)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `first_name?` (a string), `last_name?` (a string), `preferred_name?` (a string), `employee_number?` (a string), `status?` (a string), `type?` (a string), `work_email?` (a string)), or null when it is not found.

### `departments.list`

`GET /core/departments` · [docs](https://developers.zenefits.com/reference/department)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 20 by default, at most 100. |

Returns an object with `data` (an object with `data` (a list, each an object with `id` (a string), `name?` (a string))).

Paged (`nextUrl`): a walk reads the records at `data.data`.

### `locations.list`

`GET /core/locations` · [docs](https://developers.zenefits.com/reference/location)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 20 by default, at most 100. |

Returns an object with `data` (an object with `data` (a list, each an object with `id` (a string), `name?` (a string), `city?` (a string), `state?` (a string), `country?` (a string))).

Paged (`nextUrl`): a walk reads the records at `data.data`.

### `vacationRequests.list`

`GET /time_off/vacation_requests` · [docs](https://developers.zenefits.com/reference/vacation-requests)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | a string | no | `requested`, `approved`, `denied`, `cancelled` or `deleted`. |
| `person` | query | a string | no | A person's id. |
| `start_date_after` | query | a string | no | Starting on or after this date (YYYY-MM-DD). |
| `end_date_before` | query | a string | no | Ending on or before this date (YYYY-MM-DD). |
| `limit` | query | an integer | no | 20 by default, at most 100. |

Returns an object with `data` (an object with `data` (a list, each an object with `id` (a string), `status?` (a string), `start_date?` (a string), `end_date?` (a string), `hours?` (a string), `created_date?` (a string), `approved_date?` (a string), `person?` (an object with `url?` (a string)))).

Paged (`nextUrl`): a walk reads the records at `data.data`.

### `vacationRequests.get`

`GET /time_off/vacation_requests/{id}` · [docs](https://developers.zenefits.com/reference/vacation-requests)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `status?` (a string), `start_date?` (a string), `end_date?` (a string), `hours?` (a string), `created_date?` (a string), `approved_date?` (a string), `person?` (an object with `url?` (a string))), or null when it is not found.

### `vacationTypes.list`

`GET /time_off/vacation_types` · [docs](https://developers.zenefits.com/reference/vacation-types)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 20 by default, at most 100. |

Returns an object with `data` (an object with `data` (a list, each an object with `id` (a string), `name?` (a string), `status?` (a string), `counts_as?` (a string))).

Paged (`nextUrl`): a walk reads the records at `data.data`.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `signature` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/trinet` once `webhooks: { secrets: { trinet: secret } }` holds the secret.
