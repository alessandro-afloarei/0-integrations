# Breezy HR

Generated from [`src/catalogue/breezyhr.ts`](../../src/catalogue/breezyhr.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `breezyhr`, imported from `0-integrations/catalogue/breezyhr`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.breezy.hr/reference/authorization
- Base URL: `https://api.breezy.hr/v3`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | Personal Access Token | the person, secret |  |  | From My Settings > API Keys > Create API Key in Breezy (it starts with breezy_pat_ and is shown once). It acts as your user, in each company you belong to. |

```ts
import { breezyhr } from '0-integrations/catalogue/breezyhr';

// In integrations({ ... }):
entries: [breezyhr],

// The person's form posts { secret: { apiToken } } to https://app.example.com/api/integrations/connect/breezyhr.
const api = await app.open(breezyhr, connectionId, owner);
const answer = await api?.companies.list();
```

## Operations

A key ending in `?` may be missing or null.

### `companies.list`

`GET /companies` · [docs](https://developer.breezy.hr/reference/listcompanies)

Returns a list, each an object with `_id` (a string), `name?` (a string), `friendly_id?` (a string), `creation_date?` (a string), `updated_date?` (a string).

### `positions.list`

`GET /company/{companyId}/positions` · [docs](https://developer.breezy.hr/reference/listpositions)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `companyId` | path | a string | yes | A company's _id, from companies.list. |
| `page_size` | query | an integer | yes | Turns paging on; at most 50 a page. |
| `state` | query | a string, one of `published`, `draft`, `archived`, `closed`, `pending` | no | Without it, archived positions are left out. |

Returns a list, each an object with `_id` (a string), `name?` (a string), `state?` (a string), `friendly_id?` (a string), `department?` (a string), `pipeline_id?` (a string), `creation_date?` (a string), `updated_date?` (a string).

Paged (`page`): a walk reads each answer.

### `positions.get`

`GET /company/{companyId}/position/{positionId}` · [docs](https://developer.breezy.hr/reference/getposition)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `companyId` | path | a string | yes | A company's _id, from companies.list. |
| `positionId` | path | a string | yes |  |

Returns an object with `_id` (a string), `name?` (a string), `state?` (a string), `friendly_id?` (a string), `department?` (a string), `pipeline_id?` (a string), `creation_date?` (a string), `updated_date?` (a string), or null when it is not found.

### `candidates.list`

`GET /company/{companyId}/position/{positionId}/candidates` · [docs](https://developer.breezy.hr/reference/listcandidates)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `companyId` | path | a string | yes | A company's _id, from companies.list. |
| `positionId` | path | a string | yes |  |
| `page_size` | query | an integer | yes | Turns paging on; at most 50 a page. |
| `stage_id` | query | a string | no | Only the candidates in this pipeline stage. |

Returns a list, each an object with `_id` (a string), `name?` (a string), `email_address?` (a string), `phone_number?` (a string), `headline?` (a string), `origin?` (a string), `creation_date?` (a string), `updated_date?` (a string).

Paged (`page`): a walk reads each answer.

### `candidates.get`

`GET /company/{companyId}/position/{positionId}/candidate/{candidateId}` · [docs](https://developer.breezy.hr/reference/getcandidate)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `companyId` | path | a string | yes | A company's _id, from companies.list. |
| `positionId` | path | a string | yes |  |
| `candidateId` | path | a string | yes |  |

Returns an object with `_id` (a string), `name?` (a string), `email_address?` (a string), `phone_number?` (a string), `headline?` (a string), `origin?` (a string), `creation_date?` (a string), `updated_date?` (a string), or null when it is not found.

### `candidates.create`

`POST /company/{companyId}/position/{positionId}/candidates` · [docs](https://developer.breezy.hr/reference/addcandidate)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `companyId` | path | a string | yes | A company's _id, from companies.list. |
| `positionId` | path | a string | yes |  |
| `stage_actions_enabled` | query | `false` | yes | Always false: no stage action runs. |
| `origin` | body | `sourced` | yes | Always sourced: no email goes to the candidate. |
| `name` | body | a string | yes |  |
| `email_address` | body | a string | no |  |
| `phone_number` | body | a string | no |  |
| `summary` | body | a string | no |  |
| `cover_letter` | body | a string | no |  |
| `tags` | body | a list, each a string | no |  |
| `source` | body | a string | no | A source label, such as LinkedIn. |

Returns an object with `_id` (a string), `name?` (a string), `email_address?` (a string), `phone_number?` (a string), `headline?` (a string), `origin?` (a string), `creation_date?` (a string), `updated_date?` (a string).

### `notes.create`

`POST /company/{companyId}/position/{positionId}/candidate/{candidateId}/stream` · [docs](https://developer.breezy.hr/reference/postcandidatenote)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `companyId` | path | a string | yes | A company's _id, from companies.list. |
| `positionId` | path | a string | yes |  |
| `candidateId` | path | a string | yes |  |
| `body` | body | a string | yes |  |

Returns an object with `_id` (a string), `type?` (a string), `timestamp?` (a string).

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-hook-signature` header.
Each delivery is deduped on `_id`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/breezyhr` once `webhooks: { secrets: { breezyhr: secret } }` holds the secret.
