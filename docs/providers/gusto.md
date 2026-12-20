# Gusto

Generated from [`src/catalogue/gusto.ts`](../../src/catalogue/gusto.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.gusto.com/app-integrations/docs/oauth2>
- Import: `import { gusto } from '0-integrations/catalogue/gusto'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.gusto.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.gusto` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://api.gusto.com/oauth/authorize`; the code is exchanged at `https://api.gusto.com/oauth/token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “It can read employees' dates of birth and home addresses, and their wage garnishments, such as court-ordered payments for child support or back taxes.”

- Redirect URI: `<baseUrl>/callback/gusto`.
- Scopes: none.
- Refresh: `https://api.gusto.com/oauth/token`.
- Revoke: client-authenticated `POST https://api.gusto.com/oauth/revoke` with access token (`{clientId}` is the OAuth client id).

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.employees.list(…)`

`GET /v1/companies/{company_id}/employees` · [docs](<https://docs.gusto.com/app-integrations/reference/get-v1-companies-company_id-employees>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `company_id` | path | `string` | yes | The company's UUID. |
| `terminated` | query | `boolean` | no | Those terminated, or scheduled to be. |
| `onboarded` | query | `boolean` | no | Those who completed onboarding. |
| `search_term` | query | `string` | no | A string to search for in the names. |
| `location_uuid` | query | `string` | no | A primary work location's UUID. |
| `per` | query | `integer` | no | 25 by default. |

Yields `{ uuid: string; first_name: string; last_name: string; work_email?: string; title?: string; department_uuid?: string; manager_uuid?: string; terminated?: boolean }`.

Paged (`page`), read with `for await`.

### `api.employees.get(…)`

`GET /v1/employees/{employee_id}` · [docs](<https://docs.gusto.com/app-integrations/reference/get-v1-employees>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `employee_id` | path | `string` | yes |

Returns `{ uuid: string; first_name: string; last_name: string; work_email?: string; title?: string; department_uuid?: string; manager_uuid?: string; terminated?: boolean }` (or `null` on 404).

### `api.departments.list(…)`

`GET /v1/companies/{company_uuid}/departments` · [docs](<https://docs.gusto.com/app-integrations/reference/get-companies-departments>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `company_uuid` | path | `string` | yes | The company's UUID. |

Returns `{ uuid: string; title?: string; company_uuid?: string }[]`.

### `api.locations.list(…)`

`GET /v1/companies/{company_id}/locations` · [docs](<https://docs.gusto.com/app-integrations/reference/get-v1-companies-company_id-locations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `company_id` | path | `string` | yes | The company's UUID. |
| `per` | query | `integer` | no | 25 by default. |

Yields `{ uuid: string; city?: string; state?: string; country?: string; active?: boolean }`.

Paged (`page`), read with `for await`.

### `api.timeOffRequests.list(…)`

`GET /v1/companies/{company_id}/time_off_requests` · [docs](<https://docs.gusto.com/app-integrations/reference/get-v1-companies-company_id-time_off_requests>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `company_id` | path | `string` | yes | The company's UUID. |
| `start_date` | query | `string` | no | Requests starting on or after this date (YYYY-MM-DD). |
| `end_date` | query | `string` | no | Requests ending on or before this date (YYYY-MM-DD). |

Returns `{ uuid: string; status?: string; policy_uuid?: string; employee?: { uuid?: string }; days?: unknown }[]`.

### `api.timeOffPolicies.list(…)`

`GET /v1/companies/{company_uuid}/time_off_policies` · [docs](<https://docs.gusto.com/app-integrations/reference/get-v1-companies-company_uuid-time_off_policies>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `company_uuid` | path | `string` | yes | The company's UUID. |

Returns `{ uuid: string; company_uuid: string; name: string; policy_type: string; is_active: boolean }[]`.
