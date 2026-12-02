# Justworks

Generated from [`src/catalogue/justworks.ts`](../../src/catalogue/justworks.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.justworks.com/docs/authentication/oauth>
- Id: `justworks`, imported from `0-integrations/catalogue/justworks`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://public-api.justworks.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.justworks` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://payroll.justworks.com/oauth/authorize`; the code is exchanged at `https://public-api.justworks.com/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/justworks`.
- Scopes asked: `company.basic:read`, `member.basic:read`, `time_off:read`.
- Refresh: a grant with a refresh token is refreshed at `https://public-api.justworks.com/oauth/token`.
- Revoke: RFC 7009 at `https://public-api.justworks.com/v1/oauth/revoke`, sending the refresh token, else the access token.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.members.list(…)`

`GET /v1/members` · [docs](<https://developer.justworks.com/api-reference/v1#tag/members/operation/listMembers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | a string, one of `active`, `terminated` | no |  |
| `updated_at_gte` | query | a string | no | Updated on or after this date (YYYY-MM-DD). |
| `limit` | query | an integer | no | 1 to 100; 100 by default. |

Yields each record: an object with `id` (a string), `company_id` (a string), `name` (an object with `given_name` (a string), `family_name` (a string), `preferred_name?` (a string)), `active` (a boolean), `job_title?` (a string), `department?` (an object with `id?` (a string), `name?` (a string)), `updated_at?` (a string).

Paged (`cursor`), read with `for await`.

### `api.members.get(…)`

`GET /v1/members/{member_id}` · [docs](<https://developer.justworks.com/api-reference/v1#tag/members/operation/getMemberByID>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `member_id` | path | a string | yes |  |

Returns an object with `id` (a string), `company_id` (a string), `name` (an object with `given_name` (a string), `family_name` (a string), `preferred_name?` (a string)), `active` (a boolean), `job_title?` (a string), `department?` (an object with `id?` (a string), `name?` (a string)), `updated_at?` (a string), or `null` when it is not found.

### `api.departments.list(…)`

`GET /v1/company` · [docs](<https://developer.justworks.com/api-reference/v1#tag/companies/operation/getCompany>)

Returns an object with `departments` (a list, each an object with `id` (a string), `name` (a string)).

### `api.timeOffRequests.list(…)`

`GET /v1/time-off/requests` · [docs](<https://developer.justworks.com/api-reference/v1#tag/time-off/operation/listTimeOffRequests>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `start_date` | query | a string | yes | YYYY-MM-DD. |
| `end_date` | query | a string | yes | YYYY-MM-DD. |
| `member_id` | query | a string | no |  |
| `policy_id` | query | a string | no |  |
| `status` | query | a string, one of `requested`, `approved`, `declined`, `cancelled`, `deleted`, `manual` | no |  |
| `limit` | query | an integer | no | 1 to 100; 100 by default. |

Yields each record: an object with `id` (a string), `member_id` (a string), `policy_id` (a string), `start_date` (a string), `end_date` (a string), `unit_type` (a string), `amount` (a number), `status` (a string).

Paged (`cursor`), read with `for await`.

### `api.timeOffPolicies.list(…)`

`GET /v1/time-off/policies` · [docs](<https://developer.justworks.com/api-reference/v1#tag/time-off/operation/listTimeOffPolicies>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | a string, one of `active`, `inactive` | no |  |
| `limit` | query | an integer | no | 1 to 100; 100 by default. |

Yields each record: an object with `id` (a string), `name` (a string), `status` (a string), `type` (a string), `effective_date` (a string).

Paged (`cursor`), read with `for await`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}`, hex, in the `x-justworks-webhook-signature` header, any of its `,`-separated pieces.
The timestamp, in the `x-justworks-webhook-signature-timestamp` header, is checked for age.
Each delivery is deduped on the body's `id`.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/justworks`.
