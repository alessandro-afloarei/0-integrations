# Shortcut

Generated from [`src/catalogue/shortcut.ts`](../../src/catalogue/shortcut.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.shortcut.com/api/rest/v3#Authentication>
- Import: `import { shortcut } from '0-integrations/catalogue/shortcut'`
- Categories: tasks
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.app.shortcut.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `shortcut-token` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiToken` | API token | the user, secret | A Read + Write token, made by a member who can change data: an Observer cannot through the API. Tokens may expire. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.stories.search(…)`

`GET /api/v3/search/stories` · [docs](<https://developer.shortcut.com/api/rest/v3#Search-Stories>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `query` | query | `string` | yes |
| `page_size` | query | `integer` | no |

Yields `{ id: integer; name: string; story_type: string; workflow_state_id: integer; epic_id?: integer; app_url: string; created_at: string; updated_at?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.stories.get(…)`

`GET /api/v3/stories/{storyId}` · [docs](<https://developer.shortcut.com/api/rest/v3#Get-Story>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `storyId` | path | `integer` | yes |

Returns `{ id: integer; name: string; story_type: string; workflow_state_id: integer; epic_id?: integer; app_url: string; created_at: string; updated_at?: string }` (or `null` on 404).

### `api.stories.create(…)`

`POST /api/v3/stories` · [docs](<https://developer.shortcut.com/api/rest/v3#Create-Story>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `name` | body | `string` | yes |
| `workflow_state_id` | body | `integer` | yes |
| `epic_id` | body | `integer` or `null` | no |
| `story_type` | body | `string` (`feature`, `chore`, `bug`) | no |
| `description` | body | `string` | no |

Returns `{ id: integer; name: string; story_type: string; workflow_state_id: integer; epic_id?: integer; app_url: string; created_at: string; updated_at?: string }`.

### `api.stories.update(…)`

`PUT /api/v3/stories/{storyId}` · [docs](<https://developer.shortcut.com/api/rest/v3#Update-Story>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `storyId` | path | `integer` | yes |
| `name` | body | `string` | no |
| `workflow_state_id` | body | `integer` | no |
| `epic_id` | body | `integer` or `null` | no |
| `story_type` | body | `string` (`feature`, `chore`, `bug`) | no |
| `description` | body | `string` | no |

Returns `{ id: integer; name: string; story_type: string; workflow_state_id: integer; epic_id?: integer; app_url: string; created_at: string; updated_at?: string }`.

### `api.workflows.list(…)`

`GET /api/v3/workflows` · [docs](<https://developer.shortcut.com/api/rest/v3#List-Workflows>)

Returns `{ id: integer; name: string; team_id: integer; states: { id: integer; name: string }[]; created_at: string; updated_at: string }[]`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `payload-signature`.
Deduped on body `id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/shortcut`.
