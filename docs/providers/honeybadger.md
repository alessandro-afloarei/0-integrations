# Honeybadger

Generated from [`src/catalogue/honeybadger.ts`](../../src/catalogue/honeybadger.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `honeybadger`, imported from `0-integrations/catalogue/honeybadger`
- Categories: monitoring
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.honeybadger.io/api/v3/authentication/
- Base URL: `https://{apiHost}/v3`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Region | the person | `app.honeybadger.io` | `app.honeybadger.io`, `eu-app.honeybadger.io` | Where the account is hosted: the US (app.honeybadger.io) or the EU (eu-app.honeybadger.io). |
| `apiToken` | API token | the person, secret |  |  | A user (hbu_) or account (hba_) API token, not the API v2 personal auth token, with the faults:read, faults:write and projects:read scopes: each scope is checked on its own. A token can be limited to some projects and can expire. |

```ts
import { honeybadger } from '0-integrations/catalogue/honeybadger';

// In integrations({ ... }):
entries: [honeybadger],

// The person's form posts { secret: { apiToken }, values: { apiHost } } to https://app.example.com/api/integrations/connect/honeybadger.
const api = await app.open(honeybadger, connectionId, owner);
const answer = await api?.faults.list({ project_id: … });
```

## Operations

A key ending in `?` may be missing or null.

### `faults.list`

`GET /projects/{project_id}/faults` · [docs](https://docs.honeybadger.io/api/v3/faults/list-faults/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `project_id` | path | a string | yes |  |
| `per_page` | query | an integer | no |  |

Returns an object with `data` (a list, each an object with `id` (a string), `project_id` (a string), `message` (a string), `resolved?` (a boolean), `ignored?` (a boolean), `created_at` (a string), `last_notice_at?` (a string), `links` (an object with `web` (a string))).

Paged (`nextUrl`): a walk reads the records at `data`.

### `faults.get`

`GET /projects/{project_id}/faults/{fault_id}` · [docs](https://docs.honeybadger.io/api/v3/faults/get-fault/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `project_id` | path | a string | yes |  |
| `fault_id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `project_id` (a string), `message` (a string), `resolved?` (a boolean), `ignored?` (a boolean), `created_at` (a string), `last_notice_at?` (a string), `links` (an object with `web` (a string))), or null when it is not found.

### `faults.update`

`PATCH /projects/{project_id}/faults/{fault_id}` · [docs](https://docs.honeybadger.io/api/v3/faults/update-fault/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `project_id` | path | a string | yes |  |
| `fault_id` | path | a string | yes |  |
| `resolved` | body | a boolean | no |  |
| `ignored` | body | a boolean | no |  |

Returns an object with `data` (an object with `id` (a string), `project_id` (a string), `message` (a string), `resolved?` (a boolean), `ignored?` (a boolean), `created_at` (a string), `last_notice_at?` (a string), `links` (an object with `web` (a string))).

### `projects.list`

`GET /projects` · [docs](https://docs.honeybadger.io/api/v3/projects/list-projects/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no |  |

Returns an object with `data` (a list, each an object with `id` (a string), `account_id` (a string), `name` (a string), `created_at` (a string), `links` (an object with `web` (a string))).

Paged (`nextUrl`): a walk reads the records at `data`.

## Webhook

The `honeybadger-token` header is the secret itself.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/honeybadger` once `webhooks: { secrets: { honeybadger: secret } }` holds the secret.
