# Justworks

Generated from [`src/catalogue/justworks.ts`](../../src/catalogue/justworks.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.justworks.com/docs/authentication/oauth>
- Import: `import { justworks } from '0-integrations/catalogue/justworks'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://public-api.justworks.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.justworks` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://payroll.justworks.com/oauth/authorize`; the code is exchanged at `https://public-api.justworks.com/oauth/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/justworks`.
- Scopes: `company.basic:read`, `member.basic:read`, `time_off:read`.
- Refresh: `https://public-api.justworks.com/oauth/token`.
- Revoke: none declared.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.members.list(…)`

`GET /v1/members` · [docs](<https://developer.justworks.com/api-reference/v1#tag/members/operation/listMembers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | `string` (`active`, `terminated`) | no |  |
| `updated_at_gte` | query | `string` | no | Updated on or after this date (YYYY-MM-DD). |
| `limit` | query | `integer` | no | 1 to 100; 100 by default. |

Yields `{ id: string; company_id: string; name: { given_name: string; family_name: string; preferred_name?: string }; active: boolean; job_title?: string; department?: { id?: string; name?: string }; updated_at?: string }`.

Paged (`cursor`), read with `for await`.

### `api.members.get(…)`

`GET /v1/members/{member_id}` · [docs](<https://developer.justworks.com/api-reference/v1#tag/members/operation/getMemberByID>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `member_id` | path | `string` | yes |

Returns `{ id: string; company_id: string; name: { given_name: string; family_name: string; preferred_name?: string }; active: boolean; job_title?: string; department?: { id?: string; name?: string }; updated_at?: string }` (or `null` on 404).

### `api.departments.list(…)`

`GET /v1/company` · [docs](<https://developer.justworks.com/api-reference/v1#tag/companies/operation/getCompany>)

Returns `{ departments: { id: string; name: string }[] }`.

### `api.timeOffRequests.list(…)`

`GET /v1/time-off/requests` · [docs](<https://developer.justworks.com/api-reference/v1#tag/time-off/operation/listTimeOffRequests>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `start_date` | query | `string` | yes | YYYY-MM-DD. |
| `end_date` | query | `string` | yes | YYYY-MM-DD. |
| `member_id` | query | `string` | no |  |
| `policy_id` | query | `string` | no |  |
| `status` | query | `string` (`requested`, `approved`, `declined`, `cancelled`, `deleted`, `manual`) | no |  |
| `limit` | query | `integer` | no | 1 to 100; 100 by default. |

Yields `{ id: string; member_id: string; policy_id: string; start_date: string; end_date: string; unit_type: string; amount: number; status: string }`.

Paged (`cursor`), read with `for await`.

### `api.timeOffPolicies.list(…)`

`GET /v1/time-off/policies` · [docs](<https://developer.justworks.com/api-reference/v1#tag/time-off/operation/listTimeOffPolicies>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | `string` (`active`, `inactive`) | no |  |
| `limit` | query | `integer` | no | 1 to 100; 100 by default. |

Yields `{ id: string; name: string; status: string; type: string; effective_date: string }`.

Paged (`cursor`), read with `for await`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}` (hex) in `x-justworks-webhook-signature`, any `,`-separated piece.
Timestamp in `x-justworks-webhook-signature-timestamp` (checked for age).
Deduped on body `id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/justworks`.
