# Oyster HR

Generated from [`src/catalogue/oysterhr.ts`](../../src/catalogue/oysterhr.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.oysterhr.com/docs/client-credentials-authorization.md>
- Id: `oysterhr`, imported from `0-integrations/catalogue/oysterhr`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.oysterhr.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Token

What the person enters is posted to `https://api.oysterhr.com/oauth2/token` for a short-lived token, sent on every call as a Bearer token in `authorization` and asked for again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `clientId` | Client ID | the person |  |  | For your own Oyster company: Oyster offers client credentials for internal company use; an app other companies authorize uses its authorization code grant, which this connection does not offer. Oyster restricts client credentials: ask api-support@oysterhr.com for access, then create a Developer App in the Developer tab with the read scope. The read scope reads the company's data, engagements' salaries, dates of birth and home addresses included. |
| `clientSecret` | Client secret | the person, secret |  |  |  |

- Scopes asked: `read`.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.engagements.list(…)`

`GET /v1/engagements` · [docs](<https://docs.oysterhr.com/reference/get_v1-engagements.md>)

Yields each record: an object with `engagementId` (a string), `engagementType` (a string), `state?` (a string), `role` (a string), `startDate` (a string), `countryCode` (a string), `personalDetails` (an object with `name?` (a string)), `department?` (an object with `departmentId?` (a string), `name?` (a string)).

Paged (`page`), read with `for await`.

### `api.engagements.get(…)`

`GET /v1/engagements/{id}` · [docs](<https://docs.oysterhr.com/reference/get_v1-engagements-id.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `engagementId` (a string), `engagementType` (a string), `state?` (a string), `role` (a string), `startDate` (a string), `countryCode` (a string), `personalDetails` (an object with `name?` (a string)), `department?` (an object with `departmentId?` (a string), `name?` (a string))).

### `api.departments.list(…)`

`GET /v1/departments` · [docs](<https://docs.oysterhr.com/reference/get_v1-departments.md>)

Yields each record: an object with `departmentId` (a string), `name` (a string), `description?` (a string), `engagementsCount` (an integer).

Paged (`page`), read with `for await`.

### `api.timeOffRequests.list(…)`

`GET /v1/time_off/requests` · [docs](<https://docs.oysterhr.com/reference/get_v1-time-off-requests.md>)

Yields each record: an object with `timeOffRequestId` (a string), `engagement` (an object with `engagementId` (a string)), `startDate` (a string), `endDate` (a string), `state` (a string), `submittedAt?` (a string), `approvedAt?` (a string).

Paged (`page`), read with `for await`.

### `api.timeOffRequests.get(…)`

`GET /v1/time_off/requests/{id}` · [docs](<https://docs.oysterhr.com/reference/get_v1-time-off-requests-id.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `timeOffRequestId` (a string), `engagement` (an object with `engagementId` (a string)), `startDate` (a string), `endDate` (a string), `state` (a string), `submittedAt?` (a string), `approvedAt?` (a string)).

## Webhook

The `authorization` header is the secret itself.
Each delivery is deduped on the body's `id`; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/oysterhr`.
