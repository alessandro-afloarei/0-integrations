# Paychex

Generated from [`src/catalogue/paychex.ts`](../../src/catalogue/paychex.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.paychex.com/resources/authentication>
- Id: `paychex`, imported from `0-integrations/catalogue/paychex`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.paychex.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Token

What the person enters is posted to `https://api.paychex.com/auth/oauth/v2/token` for a short-lived token, sent on every call as a Bearer token in `authorization` and asked for again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `clientId` | API key | the person |  |  |  |
| `clientSecret` | API secret | the person, secret |  |  | For your own company: the key and secret of an application you create in Paychex Flex under Company Settings, Connected Applications (a Super Admin or Security Admin can), with access to company and worker data. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.companies.list(…)`

`GET /companies` · [docs](<https://developer.paychex.com/documentation#operation/getCompanies_1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | yes | Turns paging on; 100 is advised. |

Yields each record: an object with `companyId` (a string), `displayId?` (a string), `legalName?` (a string), `hasPermission?` (a boolean).

Paged (`offset`), read with `for await`.

### `api.workers.list(…)`

`GET /companies/{companyId}/workers` · [docs](<https://developer.paychex.com/documentation#operation/getCompanyWorkers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `companyId` | path | a string | yes | A company's id (`companies.list`). |
| `limit` | query | an integer | yes | Turns paging on; 100 is advised. |
| `accept` | header | `application/vnd.paychex.workers.nonpii.v1+json` | yes | The profile without birth dates, sex, ethnicity and tax ids. |

Yields each record: an object with `workerId` (a string), `employeeId?` (a string), `workerType?` (a string), `employmentType?` (a string), `name?` (an object with `givenName?` (a string), `familyName?` (a string)), `locationId?` (a string), `organization?` (an object with `organizationId?` (a string), `name?` (a string)), `currentStatus?` (an object with `statusType?` (a string)).

Paged (`offset`), read with `for await`.

### `api.workers.get(…)`

`GET /workers/{workerId}` · [docs](<https://developer.paychex.com/documentation#operation/getWorkerUsersCommunicationsNonpii_1_1_1_1_1_1_1_1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workerId` | path | a string | yes |  |
| `accept` | header | `application/vnd.paychex.worker.nonpii.v1+json` | yes | The profile without birth dates, sex, ethnicity and tax ids. |

Returns an object with `content` (a list, each an object with `workerId` (a string), `employeeId?` (a string), `workerType?` (a string), `employmentType?` (a string), `name?` (an object with `givenName?` (a string), `familyName?` (a string)), `locationId?` (a string), `organization?` (an object with `organizationId?` (a string), `name?` (a string)), `currentStatus?` (an object with `statusType?` (a string))), or `null` when it is not found.

### `api.organizations.list(…)`

`GET /companies/{companyId}/organizations` · [docs](<https://developer.paychex.com/documentation#operation/getCompanyOrganizations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `companyId` | path | a string | yes | A company's id (`companies.list`). |
| `asof` | query | a string | no | As of this date. |

Returns an object with `content` (a list, each an object with `organizationId` (a string), `name?` (a string), `number?` (a string), `level?` (a string)).

### `api.locations.list(…)`

`GET /companies/{companyId}/locations` · [docs](<https://developer.paychex.com/documentation#operation/getCompanyLocations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `companyId` | path | a string | yes | A company's id (`companies.list`). |
| `asof` | query | a string | no | As of this date. |

Returns an object with `content` (a list, each an object with `locationId` (a string), `name?` (a string), `movedIn?` (a string), `movedOut?` (a string)).
