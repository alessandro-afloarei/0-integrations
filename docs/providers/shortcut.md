# Shortcut

Generated from [`src/catalogue/shortcut.ts`](../../src/catalogue/shortcut.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.shortcut.com/api/rest/v3#Authentication>
- Id: `shortcut`, imported from `0-integrations/catalogue/shortcut`
- Categories: tasks
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.app.shortcut.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call in the `shortcut-token` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API token | the person, secret |  |  | A Read + Write token, made by a member who can change data: an Observer cannot through the API. Tokens may expire. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.stories.search(…)`

`GET /api/v3/search/stories` · [docs](<https://developer.shortcut.com/api/rest/v3#Search-Stories>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | a string | yes |  |
| `page_size` | query | an integer | no |  |

Yields each record: an object with `id` (an integer), `name` (a string), `story_type` (a string), `workflow_state_id` (an integer), `epic_id?` (an integer), `app_url` (a string), `created_at` (a string), `updated_at?` (a string).

Paged (`nextUrl`), read with `for await`.

### `api.stories.get(…)`

`GET /api/v3/stories/{storyId}` · [docs](<https://developer.shortcut.com/api/rest/v3#Get-Story>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `storyId` | path | an integer | yes |  |

Returns an object with `id` (an integer), `name` (a string), `story_type` (a string), `workflow_state_id` (an integer), `epic_id?` (an integer), `app_url` (a string), `created_at` (a string), `updated_at?` (a string), or `null` when it is not found.

### `api.stories.create(…)`

`POST /api/v3/stories` · [docs](<https://developer.shortcut.com/api/rest/v3#Create-Story>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | a string | yes |  |
| `workflow_state_id` | body | an integer | yes |  |
| `epic_id` | body | an integer, or null | no |  |
| `story_type` | body | a string, one of `feature`, `chore`, `bug` | no |  |
| `description` | body | a string | no |  |

Returns an object with `id` (an integer), `name` (a string), `story_type` (a string), `workflow_state_id` (an integer), `epic_id?` (an integer), `app_url` (a string), `created_at` (a string), `updated_at?` (a string).

### `api.stories.update(…)`

`PUT /api/v3/stories/{storyId}` · [docs](<https://developer.shortcut.com/api/rest/v3#Update-Story>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `storyId` | path | an integer | yes |  |
| `name` | body | a string | no |  |
| `workflow_state_id` | body | an integer | no |  |
| `epic_id` | body | an integer, or null | no |  |
| `story_type` | body | a string, one of `feature`, `chore`, `bug` | no |  |
| `description` | body | a string | no |  |

Returns an object with `id` (an integer), `name` (a string), `story_type` (a string), `workflow_state_id` (an integer), `epic_id?` (an integer), `app_url` (a string), `created_at` (a string), `updated_at?` (a string).

### `api.workflows.list(…)`

`GET /api/v3/workflows` · [docs](<https://developer.shortcut.com/api/rest/v3#List-Workflows>)

Returns a list, each an object with `id` (an integer), `name` (a string), `team_id` (an integer), `states` (a list, each an object with `id` (an integer), `name` (a string)), `created_at` (a string), `updated_at` (a string).

## Webhook

HMAC-SHA256 of the raw body, hex, in the `payload-signature` header.
Each delivery is deduped on the body's `id`; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/shortcut`.
