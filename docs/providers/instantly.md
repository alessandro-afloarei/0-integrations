# Instantly

Generated from [`src/catalogue/instantly.ts`](../../src/catalogue/instantly.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `instantly`, imported from `0-integrations/catalogue/instantly`
- Categories: sales
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.instantly.ai/getting-started/authorization
- Base URL: `https://api.instantly.ai/api/v2`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | An API v2 key, under Settings, then Integrations, then API Keys, with the workspaces:read, campaigns:read, leads:read, leads:create and leads:update scopes. |

```ts
import { instantly } from '0-integrations/catalogue/instantly';

// In integrations({ ... }):
entries: [instantly],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/instantly.
const api = await app.open(instantly, connectionId, owner);
const answer = await api?.campaigns.list();
```

## Operations

A key ending in `?` may be missing or null.

### `campaigns.list`

`GET /campaigns` · [docs](https://developer.instantly.ai/api-reference/campaign/list-campaign)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 1 to 100. |

Returns an object with `items` (a list, each an object with `id` (a string), `name` (a string), `status` (a number), `timestamp_created` (a string), `timestamp_updated` (a string)).

Paged (`cursor`): a walk reads the records at `items`.

### `leads.list`

`POST /leads/list` · [docs](https://developer.instantly.ai/api-reference/lead/list-leads)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `campaign` | body | a string | no |  |
| `limit` | body | an integer | no | 1 to 100. |

Returns an object with `items` (a list, each an object with `id` (a string), `email?` (a string), `first_name?` (a string), `last_name?` (a string), `company_name?` (a string), `campaign?` (a string), `timestamp_created` (a string), `timestamp_updated` (a string)).

Paged (`cursor`): a walk reads the records at `items`.

### `leads.get`

`GET /leads/{id}` · [docs](https://developer.instantly.ai/api-reference/lead/get-lead)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `email?` (a string), `first_name?` (a string), `last_name?` (a string), `company_name?` (a string), `campaign?` (a string), `timestamp_created` (a string), `timestamp_updated` (a string), or null when it is not found.

### `leads.create`

`POST /leads` · [docs](https://developer.instantly.ai/api-reference/lead/create-lead)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | a string | no |  |
| `campaign` | body | a string | no |  |
| `first_name` | body | a string | no |  |
| `last_name` | body | a string | no |  |
| `company_name` | body | a string | no |  |
| `job_title` | body | a string | no |  |
| `phone` | body | a string | no |  |
| `website` | body | a string | no |  |

Returns an object with `id` (a string), `email?` (a string), `first_name?` (a string), `last_name?` (a string), `company_name?` (a string), `campaign?` (a string), `timestamp_created` (a string), `timestamp_updated` (a string).

### `leads.update`

`PATCH /leads/{id}` · [docs](https://developer.instantly.ai/api-reference/lead/patch-lead)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `first_name` | body | a string, or null | no |  |
| `last_name` | body | a string, or null | no |  |
| `company_name` | body | a string, or null | no |  |
| `job_title` | body | a string, or null | no |  |
| `phone` | body | a string, or null | no |  |
| `website` | body | a string, or null | no |  |

Returns an object with `id` (a string), `email?` (a string), `first_name?` (a string), `last_name?` (a string), `company_name?` (a string), `campaign?` (a string), `timestamp_created` (a string), `timestamp_updated` (a string).
