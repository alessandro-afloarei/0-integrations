# Justworks

Generated from [`src/catalogue/justworks.ts`](../../src/catalogue/justworks.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `justworks`, imported from `0-integrations/catalogue/justworks`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.justworks.com/docs/authentication/oauth
- Base URL: `https://public-api.justworks.com`

## Sign-in

### OAuth 2

The person consents at `https://payroll.justworks.com/oauth/authorize`; the code is exchanged at `https://public-api.justworks.com/oauth/token`.

- Scopes asked: `company.basic:read`, `member.basic:read`, `time_off:read`.
- Refresh: a grant with a refresh token is refreshed at `https://public-api.justworks.com/oauth/token`.
- Revoke: none declared.

```ts
import { justworks } from '0-integrations/catalogue/justworks';

// In integrations({ ... }):
entries: [justworks],
oauth: { justworks: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/justworks; the person starts with a form posted to https://app.example.com/api/integrations/connect/justworks.
const api = await app.open(justworks, connectionId, owner);
const answer = await api?.members.list();
```

## Operations

A key ending in `?` may be missing or null.

### `members.list`

`GET /v1/members` · [docs](https://developer.justworks.com/api-reference/v1#tag/members/operation/listMembers)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | a string, one of `active`, `terminated` | no |  |
| `updated_at_gte` | query | a string | no | Updated on or after this date (YYYY-MM-DD). |
| `limit` | query | an integer | no | 1 to 100; 100 by default. |

Returns an object with `items` (a list, each an object with `id` (a string), `company_id` (a string), `name` (an object with `given_name` (a string), `family_name` (a string), `preferred_name?` (a string)), `active` (a boolean), `job_title?` (a string), `department?` (an object with `id?` (a string), `name?` (a string)), `updated_at?` (a string)).

Paged (`cursor`): a walk reads the records at `items`.

### `members.get`

`GET /v1/members/{member_id}` · [docs](https://developer.justworks.com/api-reference/v1#tag/members/operation/getMemberByID)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `member_id` | path | a string | yes |  |

Returns an object with `id` (a string), `company_id` (a string), `name` (an object with `given_name` (a string), `family_name` (a string), `preferred_name?` (a string)), `active` (a boolean), `job_title?` (a string), `department?` (an object with `id?` (a string), `name?` (a string)), `updated_at?` (a string), or null when it is not found.

### `departments.list`

`GET /v1/company` · [docs](https://developer.justworks.com/api-reference/v1#tag/companies/operation/getCompany)

Returns an object with `departments` (a list, each an object with `id` (a string), `name` (a string)).

### `timeOffRequests.list`

`GET /v1/time-off/requests` · [docs](https://developer.justworks.com/api-reference/v1#tag/time-off/operation/listTimeOffRequests)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `start_date` | query | a string | yes | YYYY-MM-DD. |
| `end_date` | query | a string | yes | YYYY-MM-DD. |
| `member_id` | query | a string | no |  |
| `policy_id` | query | a string | no |  |
| `status` | query | a string, one of `requested`, `approved`, `declined`, `cancelled`, `deleted`, `manual` | no |  |
| `limit` | query | an integer | no | 1 to 100; 100 by default. |

Returns an object with `items` (a list, each an object with `id` (a string), `member_id` (a string), `policy_id` (a string), `start_date` (a string), `end_date` (a string), `unit_type` (a string), `amount` (a number), `status` (a string)).

Paged (`cursor`): a walk reads the records at `items`.

### `timeOffPolicies.list`

`GET /v1/time-off/policies` · [docs](https://developer.justworks.com/api-reference/v1#tag/time-off/operation/listTimeOffPolicies)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | a string, one of `active`, `inactive` | no |  |
| `limit` | query | an integer | no | 1 to 100; 100 by default. |

Returns an object with `items` (a list, each an object with `id` (a string), `name` (a string), `status` (a string), `type` (a string), `effective_date` (a string)).

Paged (`cursor`): a walk reads the records at `items`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}`, hex, in the `x-justworks-webhook-signature` header, any of its `,`-separated pieces.
The timestamp, in the `x-justworks-webhook-signature-timestamp` header, is checked for age.
Each delivery is deduped on `id`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/justworks` once `webhooks: { secrets: { justworks: secret } }` holds the secret.
