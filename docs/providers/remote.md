# Remote

Generated from [`src/catalogue/remote.ts`](../../src/catalogue/remote.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `remote`, imported from `0-integrations/catalogue/remote`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.remote.com/docs/authorization-code-flow
- Base URL: `https://{host}`

## Sign-in

### OAuth 2

The person consents at `https://{host}/auth/oauth2/authorize`; the code is exchanged at `https://{host}/auth/oauth2/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Environment | the person | `gateway.remote.com` | `gateway.remote.com`, `gateway.remote-sandbox.com` | Production, or the sandbox; each has its own credentials and data. |
| `apiToken` | API token | the person, secret |  |  | For your own Remote company: a Customer API token a company admin or owner generates under Company Settings, then Integrations & APIs, with read access to employments, departments and time off. It acts as that admin. ra_live_ tokens are for production, ra_test_ for the sandbox. A product for other companies uses the OAuth 2 sign-in. |

Before consenting, the person reads: “Only an Owner or Admin of your Remote company can approve it. It acts as you for that one company and can also read employees' home addresses, bank account details, personal details such as dates of birth, tax details and emergency contacts, and contractors' pay rates.”

- Scopes asked: `employment:read`, `company_department:read`, `timeoff:read`.
- Refresh: a grant with a refresh token is refreshed at `https://{host}/auth/oauth2/token`.
- Revoke: none declared.

```ts
import { remote } from '0-integrations/catalogue/remote';

// In integrations({ ... }):
entries: [remote],
oauth: { remote: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/remote; the person starts with a form posted to https://app.example.com/api/integrations/connect/remote.
const api = await app.open(remote, connectionId, owner);
const answer = await api?.employments.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Environment | the person | `gateway.remote.com` | `gateway.remote.com`, `gateway.remote-sandbox.com` | Production, or the sandbox; each has its own credentials and data. |
| `apiToken` | API token | the person, secret |  |  | For your own Remote company: a Customer API token a company admin or owner generates under Company Settings, then Integrations & APIs, with read access to employments, departments and time off. It acts as that admin. ra_live_ tokens are for production, ra_test_ for the sandbox. A product for other companies uses the OAuth 2 sign-in. |

```ts
import { remote } from '0-integrations/catalogue/remote';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(remote, 'key')],

// The person's form posts { secret: { apiToken }, values: { host } } to https://app.example.com/api/integrations/connect/remote.
const api = await app.open(remote, connectionId, owner);
const answer = await api?.employments.list();
```

## Operations

A key ending in `?` may be missing or null.

### `employments.list`

`GET /v1/employments` · [docs](https://developer.remote.com/reference/get_v1_employments)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `company_id` | query | a string | no |  |
| `email` | query | a string | no | The login email. |
| `name` | query | a string | no | Words of the employee's name, each matched in part. |
| `status` | query | a string | no | One or more statuses, comma separated (`active`, `incomplete`, …). |
| `page_size` | query | an integer | no | 20 by default, at most 100. |

Returns an object with `data` (an object with `employments` (a list, each an object with `id` (a string), `full_name` (a string), `status` (a string), `type` (a string), `job_title?` (a string), `employment_model?` (a string), `work_email?` (a string), `department_id?` (a string))).

Paged (`page`): a walk reads the records at `data.employments`.

### `employments.get`

`GET /v1/employments/{employment_id}` · [docs](https://developer.remote.com/reference/get_v1_employments_employment_id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `employment_id` | path | a string | yes |  |

Returns an object with `data` (an object with `employment` (an object with `id` (a string), `full_name` (a string), `status` (a string), `type` (a string), `job_title?` (a string), `employment_model?` (a string), `work_email?` (a string), `department_id?` (a string))), or null when it is not found.

### `companyDepartments.list`

`GET /v1/company-departments` · [docs](https://developer.remote.com/reference/get_v1_company-departments)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `company_id` | query | a string | yes | The company's id (identify's). |
| `page_size` | query | an integer | no | 20 by default, at most 100. |

Returns an object with `data` (an object with `company_departments` (a list, each an object with `id` (a string), `company_id` (a string), `name` (a string))).

Paged (`page`): a walk reads the records at `data.company_departments`.

### `timeoff.list`

`GET /v1/timeoff` · [docs](https://developer.remote.com/reference/get_v1_timeoff)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `employment_id` | query | a string | no |  |
| `status` | query | a string | no | `requested`, `approved`, `cancelled`, `declined`, `taken` or `cancel_requested`. |
| `start_date` | query | a string | no | An ISO 8601 date; with `end_date`, the records overlapping the window. |
| `end_date` | query | a string | no | An ISO 8601 date. |
| `page_size` | query | an integer | no | 20 by default, at most 500. |

Returns an object with `data` (an object with `timeoffs` (a list, each an object with `id` (a string), `employment_id` (a string), `status` (a string), `start_date` (a string), `end_date` (a string), `leave_policy_variant_id?` (a string), `updated_at?` (a string))).

Paged (`page`): a walk reads the records at `data.timeoffs`.

### `timeoff.get`

`GET /v1/timeoff/{id}` · [docs](https://developer.remote.com/reference/get_v1_timeoff_id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `timeoff` (an object with `id` (a string), `employment_id` (a string), `status` (a string), `start_date` (a string), `end_date` (a string), `leave_policy_variant_id?` (a string), `updated_at?` (a string))), or null when it is not found.

### `timeoffTypes.list`

`GET /v1/timeoff/types` · [docs](https://developer.remote.com/reference/get_v1_timeoff_types)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `type` | query | a string, one of `contractor`, `full_time` | no | Full-time types when not given. |

Returns an object with `data` (an object with `timeoff_types` (a list, each an object with `name` (a string), `description?` (a string))).

## Webhook

HMAC-SHA256 of `{body}:{timestamp}`, hex, in the `x-remote-signature` header.
The timestamp, in the `x-remote-timestamp` header, is checked for age.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/remote` once `webhooks: { secrets: { remote: secret } }` holds the secret.
