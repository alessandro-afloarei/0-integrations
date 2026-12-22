# Deel

Generated from [`src/catalogue/deel.ts`](../../src/catalogue/deel.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.deel.com/api/oauth>
- Import: `import { deel } from '0-integrations/catalogue/deel'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.letsdeel.com/rest`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.deel` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://app.deel.com/oauth2/authorize`; the code is exchanged at `https://app.deel.com/oauth2/tokens`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “It can also read people's birth dates, addresses, nationalities, national and tax ids, pay rates, gender, ethnicity and emergency contacts, and the reasons they give for time off.”

- Redirect URI: `<baseUrl>/callback/deel`.
- Scopes: `organizations:read`, `people:read`, `worker:read`, `time-off:read`.
- Refresh: `https://app.deel.com/oauth2/tokens`.
- Revoke: none declared.

### Key

Use `signInWith(deel, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiToken` | Organization token | the user, secret | For your own organization: an organization token, from All Settings, Developer, Tokens, acts for the whole organization. Give it the read scopes organizations:read, people:read, worker:read and time-off:read. Its Hide personally identifiable information and Hide compensation data switches redact those fields. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.people.list(…)`

`GET /people` · [docs](<https://developer.deel.com/api/stable/hris-endpoints/people/get-people>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `limit` | query | `integer` | no |
| `search` | query | `string` | no |

Yields `{ id: string; full_name?: string; first_name?: string; last_name?: string; job_title?: string; hiring_status?: string; worker_id?: unknown; updated_at?: string }`.

Paged (`offset`), read with `for await`.

### `api.people.get(…)`

`GET /people/{hris_profile_id}` · [docs](<https://developer.deel.com/api/stable/hris-endpoints/people/get-person-by-id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `hris_profile_id` | path | `string` | yes | A person's `id` from people.list. |

Returns `{ data: { id: string; full_name?: string; first_name?: string; last_name?: string; job_title?: string; hiring_status?: string; worker_id?: unknown; updated_at?: string } }`.

### `api.organizationStructures.list(…)`

`GET /hris/organization_structures` · [docs](<https://developer.deel.com/api/stable/hris-endpoints/organization-structure/get-organization-structures>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `offset` | query | `integer` | no | 0 by default. |
| `limit` | query | `number` | no |  |

Returns `{ data?: { id: string; name?: string; type?: string; external_id?: string; teams_count?: integer; teams?: { id?: string; name?: string; parent?: string }[] }[] }`.

### `api.locations.list(…)`

`GET /working-locations` · [docs](<https://developer.deel.com/api/stable/reference/endpoints/organizations/get-working-locations-v-2026-01-01>)

Returns `{ data: { id: number; name: string }[] }`.

### `api.timeOffRequests.list(…)`

`GET /time_offs/profile/{hris_profile_id}` · [docs](<https://developer.deel.com/api/stable/hris-endpoints/time-off/get-time-off-profile>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `hris_profile_id` | path | `string` | yes | A person's `id` from people.list. |
| `start_date` | query | `string` | no |  |
| `end_date` | query | `string` | no |  |
| `page_size` | query | `integer` | no |  |

Yields `{ id: string; status?: string; start_date?: string; end_date?: string; time_off_type_id?: string; requested_at?: string; approved_at?: string; updated_at?: string }`.

Paged (`cursor`), read with `for await`.

### `api.policies.list(…)`

`GET /time_offs/profile/{hris_profile_id}/policies` · [docs](<https://developer.deel.com/api/stable/hris-endpoints/time-off/get-time-off-policies>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `hris_profile_id` | path | `string` | yes | A person's `id` from people.list. |

Returns `{ policies?: { id: string; leave_type?: string; time_off_types?: { id?: string }[] }[] }`.

## Webhook

HMAC-SHA256 of `POST{body}` (hex) in `x-deel-signature`.

Webhook endpoint: `<baseUrl>/webhooks/deel`.
