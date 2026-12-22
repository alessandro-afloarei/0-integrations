# Oyster HR

Generated from [`src/catalogue/oysterhr.ts`](../../src/catalogue/oysterhr.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.oysterhr.com/docs/client-credentials-authorization.md>
- Import: `import { oysterhr } from '0-integrations/catalogue/oysterhr'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.oysterhr.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Token

Credentials are posted to `https://api.oysterhr.com/oauth2/token` for a short-lived token, sent as a Bearer token in `authorization` and renewed on expiry or 401; nothing is revoked.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `clientId` | Client ID | the user | For your own Oyster company: Oyster offers client credentials for internal company use; an app other companies authorize uses its authorization code grant, which this connection does not offer. Oyster restricts client credentials: ask api-support@oysterhr.com for access, then create a Developer App in the Developer tab with the read scope. The read scope reads the company's data, engagements' salaries, dates of birth and home addresses included. |
| `clientSecret` | Client secret | the user, secret |  |

- Scopes: `read`.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.engagements.list(…)`

`GET /v1/engagements` · [docs](<https://docs.oysterhr.com/reference/get_v1-engagements.md>)

Yields `{ engagementId: string; engagementType: string; state?: string; role: string; startDate: string; countryCode: string; personalDetails: { name?: string }; department?: { departmentId?: string; name?: string } }`.

Paged (`page`), read with `for await`.

### `api.engagements.get(…)`

`GET /v1/engagements/{id}` · [docs](<https://docs.oysterhr.com/reference/get_v1-engagements-id.md>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ data: { engagementId: string; engagementType: string; state?: string; role: string; startDate: string; countryCode: string; personalDetails: { name?: string }; department?: { departmentId?: string; name?: string } } }`.

### `api.departments.list(…)`

`GET /v1/departments` · [docs](<https://docs.oysterhr.com/reference/get_v1-departments.md>)

Yields `{ departmentId: string; name: string; description?: string; engagementsCount: integer }`.

Paged (`page`), read with `for await`.

### `api.timeOffRequests.list(…)`

`GET /v1/time_off/requests` · [docs](<https://docs.oysterhr.com/reference/get_v1-time-off-requests.md>)

Yields `{ timeOffRequestId: string; engagement: { engagementId: string }; startDate: string; endDate: string; state: string; submittedAt?: string; approvedAt?: string }`.

Paged (`page`), read with `for await`.

### `api.timeOffRequests.get(…)`

`GET /v1/time_off/requests/{id}` · [docs](<https://docs.oysterhr.com/reference/get_v1-time-off-requests-id.md>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ data: { timeOffRequestId: string; engagement: { engagementId: string }; startDate: string; endDate: string; state: string; submittedAt?: string; approvedAt?: string } }`.

## Webhook

Header `authorization` matches the shared secret.
Deduped on body `id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/oysterhr`.
