# Shortcut

Generated from [`src/catalogue/shortcut.ts`](../../src/catalogue/shortcut.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `shortcut`, imported from `0-integrations/catalogue/shortcut`
- Categories: tasks
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.shortcut.com/api/rest/v3#Authentication
- Base URL: `https://api.app.shortcut.com`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API token | the person, secret |  |  | A Read + Write token, made by a member who can change data: an Observer cannot through the API. Tokens may expire. |

```ts
import { shortcut } from '0-integrations/catalogue/shortcut';

// In integrations({ ... }):
entries: [shortcut],

// The person's form posts { secret: { apiToken } } to https://app.example.com/api/integrations/connect/shortcut.
const api = await app.open(shortcut, connectionId, owner);
const answer = await api?.stories.search({ query: … });
```

## Operations

A key ending in `?` may be missing or null.

### `stories.search`

`GET /api/v3/search/stories` · [docs](https://developer.shortcut.com/api/rest/v3#Search-Stories)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | a string | yes |  |
| `page_size` | query | an integer | no |  |

Returns an object with `data` (a list, each an object with `id` (an integer), `name` (a string), `story_type` (a string), `workflow_state_id` (an integer), `epic_id?` (an integer), `app_url` (a string), `created_at` (a string), `updated_at?` (a string)).

Paged (`nextUrl`): a walk reads the records at `data`.

### `stories.get`

`GET /api/v3/stories/{storyId}` · [docs](https://developer.shortcut.com/api/rest/v3#Get-Story)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `storyId` | path | an integer | yes |  |

Returns an object with `id` (an integer), `name` (a string), `story_type` (a string), `workflow_state_id` (an integer), `epic_id?` (an integer), `app_url` (a string), `created_at` (a string), `updated_at?` (a string), or null when it is not found.

### `stories.create`

`POST /api/v3/stories` · [docs](https://developer.shortcut.com/api/rest/v3#Create-Story)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | a string | yes |  |
| `workflow_state_id` | body | an integer | yes |  |
| `epic_id` | body | an integer, or null | no |  |
| `story_type` | body | a string, one of `feature`, `chore`, `bug` | no |  |
| `description` | body | a string | no |  |

Returns an object with `id` (an integer), `name` (a string), `story_type` (a string), `workflow_state_id` (an integer), `epic_id?` (an integer), `app_url` (a string), `created_at` (a string), `updated_at?` (a string).

### `stories.update`

`PUT /api/v3/stories/{storyId}` · [docs](https://developer.shortcut.com/api/rest/v3#Update-Story)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `storyId` | path | an integer | yes |  |
| `name` | body | a string | no |  |
| `workflow_state_id` | body | an integer | no |  |
| `epic_id` | body | an integer, or null | no |  |
| `story_type` | body | a string, one of `feature`, `chore`, `bug` | no |  |
| `description` | body | a string | no |  |

Returns an object with `id` (an integer), `name` (a string), `story_type` (a string), `workflow_state_id` (an integer), `epic_id?` (an integer), `app_url` (a string), `created_at` (a string), `updated_at?` (a string).

### `workflows.list`

`GET /api/v3/workflows` · [docs](https://developer.shortcut.com/api/rest/v3#List-Workflows)

Returns a list, each an object with `id` (an integer), `name` (a string), `team_id` (an integer), `states` (a list, each an object with `id` (an integer), `name` (a string)), `created_at` (a string), `updated_at` (a string).

## Webhook

HMAC-SHA256 of the raw body, hex, in the `payload-signature` header.
Each delivery is deduped on `id`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/shortcut` once `webhooks: { secrets: { shortcut: secret } }` holds the secret.
