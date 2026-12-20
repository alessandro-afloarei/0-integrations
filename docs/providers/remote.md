# Remote

Generated from [`src/catalogue/remote.ts`](../../src/catalogue/remote.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.remote.com/docs/authorization-code-flow>
- Import: `import { remote } from '0-integrations/catalogue/remote'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.remote` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://{host}/auth/oauth2/authorize`; the code is exchanged at `https://{host}/auth/oauth2/token`; the access token is sent as a Bearer token in `authorization`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Environment | the app (pin it in `oauth.remote.values`) | `gateway.remote.com` | `gateway.remote.com`, `gateway.remote-sandbox.com` | Production, or the sandbox: the one your partner credentials were provisioned for. Each has its own data. |

Before consenting, the user reads: “Only an Owner or Admin of your Remote company can approve it. It acts as you for that one company and can also read employees' home addresses, bank account details, personal details such as dates of birth, tax details and emergency contacts, and contractors' pay rates.”

- Redirect URI: `<baseUrl>/callback/remote`.
- Scopes: `employment:read`, `company_department:read`, `timeoff:read`.
- Refresh: `https://{host}/auth/oauth2/token`.
- Revoke: none declared.

### Key

Use `signInWith(remote, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Environment | the user | `gateway.remote.com` | `gateway.remote.com`, `gateway.remote-sandbox.com` | Production, or the sandbox; each has its own tokens and data. |
| `apiToken` | API token | the user, secret |  |  | For your own Remote company: a Customer API token a company admin or owner generates under Company Settings, then Integrations \& APIs, with read access to employments, departments and time off. It acts as that admin. ra\_live\_ tokens are for production, ra\_test\_ for the sandbox. A product for other companies uses the OAuth 2 sign-in. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.employments.list(…)`

`GET /v1/employments` · [docs](<https://developer.remote.com/reference/get_v1_employments>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `company_id` | query | `string` | no |  |
| `email` | query | `string` | no | The login email. |
| `name` | query | `string` | no | Words of the employee's name, each matched in part. |
| `status` | query | `string` | no | One or more statuses, comma separated (`active`, `incomplete`, …). |
| `page_size` | query | `integer` | no | 20 by default, at most 100. |

Yields `{ id: string; full_name: string; status: string; type: string; job_title?: string; employment_model?: string; work_email?: string; department_id?: string }`.

Paged (`page`), read with `for await`.

### `api.employments.get(…)`

`GET /v1/employments/{employment_id}` · [docs](<https://developer.remote.com/reference/get_v1_employments_employment_id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `employment_id` | path | `string` | yes |

Returns `{ data: { employment: { id: string; full_name: string; status: string; type: string; job_title?: string; employment_model?: string; work_email?: string; department_id?: string } } }` (or `null` on 404).

### `api.companyDepartments.list(…)`

`GET /v1/company-departments` · [docs](<https://developer.remote.com/reference/get_v1_company-departments>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `company_id` | query | `string` | yes | The company's id (identify's). |
| `page_size` | query | `integer` | no | 20 by default, at most 100. |

Yields `{ id: string; company_id: string; name: string }`.

Paged (`page`), read with `for await`.

### `api.timeoff.list(…)`

`GET /v1/timeoff` · [docs](<https://developer.remote.com/reference/get_v1_timeoff>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `employment_id` | query | `string` | no |  |
| `status` | query | `string` | no | `requested`, `approved`, `cancelled`, `declined`, `taken` or `cancel_requested`. |
| `start_date` | query | `string` | no | An ISO 8601 date; with `end_date`, the records overlapping the window. |
| `end_date` | query | `string` | no | An ISO 8601 date. |
| `page_size` | query | `integer` | no | 20 by default, at most 500. |

Yields `{ id: string; employment_id: string; status: string; start_date: string; end_date: string; leave_policy_variant_id?: string; updated_at?: string }`.

Paged (`page`), read with `for await`.

### `api.timeoff.get(…)`

`GET /v1/timeoff/{id}` · [docs](<https://developer.remote.com/reference/get_v1_timeoff_id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ data: { timeoff: { id: string; employment_id: string; status: string; start_date: string; end_date: string; leave_policy_variant_id?: string; updated_at?: string } } }` (or `null` on 404).

### `api.timeoffTypes.list(…)`

`GET /v1/timeoff/types` · [docs](<https://developer.remote.com/reference/get_v1_timeoff_types>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `type` | query | `string` (`contractor`, `full_time`) | no | Full-time types when not given. |

Returns `{ data: { timeoff_types: { name: string; description?: string }[] } }`.

## Webhook

HMAC-SHA256 of `{body}:{timestamp}` (hex) in `x-remote-signature`.
Timestamp in `x-remote-timestamp` (checked for age).

Webhook endpoint: `<baseUrl>/webhooks/remote`.
