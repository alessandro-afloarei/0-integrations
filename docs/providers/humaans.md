# Humaans

Generated from [`src/catalogue/humaans.ts`](../../src/catalogue/humaans.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.humaans.io/api/#authentication>
- Import: `import { humaans } from '0-integrations/catalogue/humaans'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://app.humaans.io/api`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accessToken` | API access token | the user, secret | From the API tokens page in Humaans. This entry reads with the public:read scope, and orgModel:read for org units; a token acts within its creator's role, so make it as an Owner or Admin to read every profile. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.people.list(…)`

`GET /people` · [docs](<https://docs.humaans.io/api/#list-all-people>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | `string` | no | The work email. |
| `status` | query | `string` (`all`, `newHire`, `active`, `offboarded`) | no | `active` by default. |
| `$limit` | query | `integer` | no | 100 by default, 250 at most. |

Yields `{ id: string; firstName?: string; lastName?: string; email?: string; status?: string; locationId?: string; createdAt?: string; updatedAt?: string }`.

Paged (`offset`), read with `for await`.

### `api.people.get(…)`

`GET /people/{id}` · [docs](<https://docs.humaans.io/api/#retrieve-a-person>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; firstName?: string; lastName?: string; email?: string; status?: string; locationId?: string; createdAt?: string; updatedAt?: string }` (or `null` on 404).

### `api.orgUnits.list(…)`

`GET /org-units` · [docs](<https://docs.humaans.io/api/#list-all-org-units>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `$limit` | query | `integer` | no | 100 by default, 250 at most. |

Yields `{ id: string; name?: string; code?: string; parentId?: string; orgHierarchyId?: string; isArchived?: boolean; createdAt?: string; updatedAt?: string }`.

Paged (`offset`), read with `for await`.

### `api.locations.list(…)`

`GET /locations` · [docs](<https://docs.humaans.io/api/#list-all-locations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `$limit` | query | `integer` | no | 100 by default, 250 at most. |

Yields `{ id: string; label?: string; code?: string; city?: string; countryCode?: string; timezone?: string; createdAt?: string; updatedAt?: string }`.

Paged (`offset`), read with `for await`.

### `api.timeAway.list(…)`

`GET /time-away` · [docs](<https://docs.humaans.io/api/#list-all-time-away>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `personId` | query | `string` | no |  |
| `requestStatus` | query | `string` | no | `pending`, `approved` or `declined`, where approvals are on. |
| `$limit` | query | `integer` | no | 100 by default, 250 at most. |

Yields `{ id: string; personId?: string; startDate?: string; endDate?: string; timeAwayTypeId?: string; requestStatus?: string; createdAt?: string; updatedAt?: string }`.

Paged (`offset`), read with `for await`.

### `api.timeAway.get(…)`

`GET /time-away/{id}` · [docs](<https://docs.humaans.io/api/#retrieve-a-time-away>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; personId?: string; startDate?: string; endDate?: string; timeAwayTypeId?: string; requestStatus?: string; createdAt?: string; updatedAt?: string }` (or `null` on 404).

### `api.timeAwayTypes.list(…)`

`GET /time-away-types` · [docs](<https://docs.humaans.io/api/#list-all-time-away-types>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `$limit` | query | `integer` | no | 100 by default, 250 at most. |

Yields `{ id: string; name?: string; category?: string; baseType?: string; createdAt?: string; updatedAt?: string }`.

Paged (`offset`), read with `for await`.

## Webhook

Standard Webhooks: base64 secret (optional `whsec_` prefix).
Deduped on `webhook-id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/humaans`.
