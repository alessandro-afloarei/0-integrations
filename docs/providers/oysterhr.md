# Oyster HR

Generated from [`src/catalogue/oysterhr.ts`](../../src/catalogue/oysterhr.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `oysterhr`, imported from `0-integrations/catalogue/oysterhr`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.oysterhr.com/docs/client-credentials-authorization.md
- Base URL: `https://api.oysterhr.com`

## Sign-in

### Token

What the person enters is posted to `https://api.oysterhr.com/oauth2/token` for a short-lived token, asked again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `clientId` | Client ID | the person |  |  | For your own Oyster company: Oyster offers client credentials for internal company use; an app other companies authorize uses its authorization code grant, which this connection does not offer. Oyster restricts client credentials: ask api-support@oysterhr.com for access, then create a Developer App in the Developer tab with the read scope. The read scope reads the company's data, engagements' salaries, dates of birth and home addresses included. |
| `clientSecret` | Client secret | the person, secret |  |  |  |

```ts
import { oysterhr } from '0-integrations/catalogue/oysterhr';

// In integrations({ ... }):
entries: [oysterhr],

// The person's form posts { secret: { clientSecret }, values: { clientId } } to https://app.example.com/api/integrations/connect/oysterhr.
const api = await app.open(oysterhr, connectionId, owner);
const answer = await api?.engagements.list();
```

## Operations

A key ending in `?` may be missing or null.

### `engagements.list`

`GET /v1/engagements` · [docs](https://docs.oysterhr.com/reference/get_v1-engagements.md)

Returns an object with `data` (a list, each an object with `engagementId` (a string), `engagementType` (a string), `state?` (a string), `role` (a string), `startDate` (a string), `countryCode` (a string), `personalDetails` (an object with `name?` (a string)), `department?` (an object with `departmentId?` (a string), `name?` (a string))).

Paged (`page`): a walk reads the records at `data`.

### `engagements.get`

`GET /v1/engagements/{id}` · [docs](https://docs.oysterhr.com/reference/get_v1-engagements-id.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `engagementId` (a string), `engagementType` (a string), `state?` (a string), `role` (a string), `startDate` (a string), `countryCode` (a string), `personalDetails` (an object with `name?` (a string)), `department?` (an object with `departmentId?` (a string), `name?` (a string))).

### `departments.list`

`GET /v1/departments` · [docs](https://docs.oysterhr.com/reference/get_v1-departments.md)

Returns an object with `data` (a list, each an object with `departmentId` (a string), `name` (a string), `description?` (a string), `engagementsCount` (an integer)).

Paged (`page`): a walk reads the records at `data`.

### `timeOffRequests.list`

`GET /v1/time_off/requests` · [docs](https://docs.oysterhr.com/reference/get_v1-time-off-requests.md)

Returns an object with `data` (a list, each an object with `timeOffRequestId` (a string), `engagement` (an object with `engagementId` (a string)), `startDate` (a string), `endDate` (a string), `state` (a string), `submittedAt?` (a string), `approvedAt?` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `timeOffRequests.get`

`GET /v1/time_off/requests/{id}` · [docs](https://docs.oysterhr.com/reference/get_v1-time-off-requests-id.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `timeOffRequestId` (a string), `engagement` (an object with `engagementId` (a string)), `startDate` (a string), `endDate` (a string), `state` (a string), `submittedAt?` (a string), `approvedAt?` (a string)).

## Webhook

The `authorization` header is the secret itself.
Each delivery is deduped on `id`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/oysterhr` once `webhooks: { secrets: { oysterhr: secret } }` holds the secret.
