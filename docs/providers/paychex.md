# Paychex

Generated from [`src/catalogue/paychex.ts`](../../src/catalogue/paychex.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.paychex.com/resources/authentication>
- Import: `import { paychex } from '0-integrations/catalogue/paychex'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.paychex.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Token

Credentials are posted to `https://api.paychex.com/auth/oauth/v2/token` for a short-lived token, sent as a Bearer token in `authorization` and renewed on expiry or 401; nothing is revoked.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `clientId` | API key | the user |  |
| `clientSecret` | API secret | the user, secret | For your own company: the key and secret of an application you create in Paychex Flex under Company Settings, Connected Applications (a Super Admin or Security Admin can), with access to company and worker data. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.companies.list(…)`

`GET /companies` · [docs](<https://developer.paychex.com/documentation#operation/getCompanies_1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | yes | Turns paging on; 100 is advised. |

Yields `{ companyId: string; displayId?: string; legalName?: string; hasPermission?: boolean }`.

Paged (`offset`), read with `for await`.

### `api.workers.list(…)`

`GET /companies/{companyId}/workers` · [docs](<https://developer.paychex.com/documentation#operation/getCompanyWorkers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `companyId` | path | `string` | yes | A company's id (`companies.list`). |
| `limit` | query | `integer` | yes | Turns paging on; 100 is advised. |
| `accept` | header | `"application/vnd.paychex.workers.nonpii.v1+json"` | yes | The profile without birth dates, sex, ethnicity and tax ids. |

Yields `{ workerId: string; employeeId?: string; workerType?: string; employmentType?: string; name?: { givenName?: string; familyName?: string }; locationId?: string; organization?: { organizationId?: string; name?: string }; currentStatus?: { statusType?: string } }`.

Paged (`offset`), read with `for await`.

### `api.workers.get(…)`

`GET /workers/{workerId}` · [docs](<https://developer.paychex.com/documentation#operation/getWorkerUsersCommunicationsNonpii_1_1_1_1_1_1_1_1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workerId` | path | `string` | yes |  |
| `accept` | header | `"application/vnd.paychex.worker.nonpii.v1+json"` | yes | The profile without birth dates, sex, ethnicity and tax ids. |

Returns `{ content: { workerId: string; employeeId?: string; workerType?: string; employmentType?: string; name?: { givenName?: string; familyName?: string }; locationId?: string; organization?: { organizationId?: string; name?: string }; currentStatus?: { statusType?: string } }[] }` (or `null` on 404).

### `api.organizations.list(…)`

`GET /companies/{companyId}/organizations` · [docs](<https://developer.paychex.com/documentation#operation/getCompanyOrganizations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `companyId` | path | `string` | yes | A company's id (`companies.list`). |
| `asof` | query | `string` | no | As of this date. |

Returns `{ content: { organizationId: string; name?: string; number?: string; level?: string }[] }`.

### `api.locations.list(…)`

`GET /companies/{companyId}/locations` · [docs](<https://developer.paychex.com/documentation#operation/getCompanyLocations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `companyId` | path | `string` | yes | A company's id (`companies.list`). |
| `asof` | query | `string` | no | As of this date. |

Returns `{ content: { locationId: string; name?: string; movedIn?: string; movedOut?: string }[] }`.
