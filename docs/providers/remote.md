# Remote

Generated from [`src/catalogue/remote.ts`](../../src/catalogue/remote.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.remote.com/docs/authorization-code-flow>
- Id: `remote`, imported from `0-integrations/catalogue/remote`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.remote` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://{host}/auth/oauth2/authorize`; the code is exchanged at `https://{host}/auth/oauth2/token`; the access token is sent on every call as a Bearer token in `authorization`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Environment | the app (pin it in `oauth.remote.values`) | `gateway.remote.com` | `gateway.remote.com`, `gateway.remote-sandbox.com` | Production, or the sandbox: the one your partner credentials were provisioned for. Each has its own data. |

Before consenting, the person reads: “Only an Owner or Admin of your Remote company can approve it. It acts as you for that one company and can also read employees' home addresses, bank account details, personal details such as dates of birth, tax details and emergency contacts, and contractors' pay rates.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/remote`.
- Scopes asked: `employment:read`, `company_department:read`, `timeoff:read`.
- Refresh: a grant with a refresh token is refreshed at `https://{host}/auth/oauth2/token`.
- Revoke: none declared.

### Key

Offered in place of the first sign-in by `signInWith(remote, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Environment | the person | `gateway.remote.com` | `gateway.remote.com`, `gateway.remote-sandbox.com` | Production, or the sandbox; each has its own tokens and data. |
| `apiToken` | API token | the person, secret |  |  | For your own Remote company: a Customer API token a company admin or owner generates under Company Settings, then Integrations \& APIs, with read access to employments, departments and time off. It acts as that admin. ra\_live\_ tokens are for production, ra\_test\_ for the sandbox. A product for other companies uses the OAuth 2 sign-in. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.employments.list(…)`

`GET /v1/employments` · [docs](<https://developer.remote.com/reference/get_v1_employments>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `company_id` | query | a string | no |  |
| `email` | query | a string | no | The login email. |
| `name` | query | a string | no | Words of the employee's name, each matched in part. |
| `status` | query | a string | no | One or more statuses, comma separated (`active`, `incomplete`, …). |
| `page_size` | query | an integer | no | 20 by default, at most 100. |

Yields each record: an object with `id` (a string), `full_name` (a string), `status` (a string), `type` (a string), `job_title?` (a string), `employment_model?` (a string), `work_email?` (a string), `department_id?` (a string).

Paged (`page`), read with `for await`.

### `api.employments.get(…)`

`GET /v1/employments/{employment_id}` · [docs](<https://developer.remote.com/reference/get_v1_employments_employment_id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `employment_id` | path | a string | yes |  |

Returns an object with `data` (an object with `employment` (an object with `id` (a string), `full_name` (a string), `status` (a string), `type` (a string), `job_title?` (a string), `employment_model?` (a string), `work_email?` (a string), `department_id?` (a string))), or `null` when it is not found.

### `api.companyDepartments.list(…)`

`GET /v1/company-departments` · [docs](<https://developer.remote.com/reference/get_v1_company-departments>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `company_id` | query | a string | yes | The company's id (identify's). |
| `page_size` | query | an integer | no | 20 by default, at most 100. |

Yields each record: an object with `id` (a string), `company_id` (a string), `name` (a string).

Paged (`page`), read with `for await`.

### `api.timeoff.list(…)`

`GET /v1/timeoff` · [docs](<https://developer.remote.com/reference/get_v1_timeoff>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `employment_id` | query | a string | no |  |
| `status` | query | a string | no | `requested`, `approved`, `cancelled`, `declined`, `taken` or `cancel_requested`. |
| `start_date` | query | a string | no | An ISO 8601 date; with `end_date`, the records overlapping the window. |
| `end_date` | query | a string | no | An ISO 8601 date. |
| `page_size` | query | an integer | no | 20 by default, at most 500. |

Yields each record: an object with `id` (a string), `employment_id` (a string), `status` (a string), `start_date` (a string), `end_date` (a string), `leave_policy_variant_id?` (a string), `updated_at?` (a string).

Paged (`page`), read with `for await`.

### `api.timeoff.get(…)`

`GET /v1/timeoff/{id}` · [docs](<https://developer.remote.com/reference/get_v1_timeoff_id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `timeoff` (an object with `id` (a string), `employment_id` (a string), `status` (a string), `start_date` (a string), `end_date` (a string), `leave_policy_variant_id?` (a string), `updated_at?` (a string))), or `null` when it is not found.

### `api.timeoffTypes.list(…)`

`GET /v1/timeoff/types` · [docs](<https://developer.remote.com/reference/get_v1_timeoff_types>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `type` | query | a string, one of `contractor`, `full_time` | no | Full-time types when not given. |

Returns an object with `data` (an object with `timeoff_types` (a list, each an object with `name` (a string), `description?` (a string))).

## Webhook

HMAC-SHA256 of `{body}:{timestamp}`, hex, in the `x-remote-signature` header.
The timestamp, in the `x-remote-timestamp` header, is checked for age.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/remote`.
