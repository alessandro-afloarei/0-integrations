# Typefully

Generated from [`src/catalogue/typefully.ts`](../../src/catalogue/typefully.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://typefully.com/docs/api>
- Import: `import { typefully } from '0-integrations/catalogue/typefully'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.typefully.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | For your own Typefully account, from Settings → API: Typefully meant its API for personal automations and workflows. The key has the permissions of the user who made it; creating and editing drafts needs write access to the social set, and an account that is paused or needs a paid plan cannot create them. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.socialSets.list(…)`

`GET /v2/social-sets` · [docs](<https://typefully.com/docs/api>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 10 by default, at most 50. |

Yields `{ id: integer; name: string; username: string; profile_image_url?: string; team?: unknown }`.

Paged (`offset`), read with `for await`.

### `api.drafts.list(…)`

`GET /v2/social-sets/{social_set_id}/drafts` · [docs](<https://typefully.com/docs/api>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `social_set_id` | path | `integer` | yes |  |
| `status` | query | `string` (`draft`, `published`, `scheduled`, `planned`, `error`, `publishing`) | no |  |
| `order_by` | query | `string` (`created_at`, `-created_at`, `updated_at`, `-updated_at`, `scheduled_date`, `-scheduled_date`, `published_at`, `-published_at`) | no |  |
| `limit` | query | `integer` | no | 10 by default, at most 50. |

Yields `{ id: integer; social_set_id: integer; status: string; draft_title?: string; preview?: string; private_url: string; created_at: string; updated_at?: string }`.

Paged (`offset`), read with `for await`.

### `api.drafts.get(…)`

`GET /v2/social-sets/{social_set_id}/drafts/{draft_id}` · [docs](<https://typefully.com/docs/api>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `social_set_id` | path | `integer` | yes |
| `draft_id` | path | `integer` | yes |

Returns `{ id: integer; social_set_id: integer; status: string; draft_title?: string; preview?: string; private_url: string; created_at: string; updated_at?: string }` (or `null` on 404).

### `api.drafts.create(…)`

`POST /v2/social-sets/{social_set_id}/drafts` · [docs](<https://typefully.com/docs/api>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `social_set_id` | path | `integer` | yes |  |
| `platforms` | body | `unknown` | yes | Each platform's configuration by name (x, linkedin, mastodon, threads, bluesky, substack, x\_article): `{ enabled, posts: [{ text }] }`. |
| `draft_title` | body | `string` | no | For internal organization only; not posted. |
| `scratchpad_text` | body | `string` | no | Plain text notes for the draft. |
| `tags` | body | `string[]` | no | Tag slugs (not names) that already exist in the social set. |

Returns `{ id: integer; social_set_id: integer; status: string; draft_title?: string; preview?: string; private_url: string; created_at: string; updated_at?: string }`.

### `api.drafts.update(…)`

`PATCH /v2/social-sets/{social_set_id}/drafts/{draft_id}` · [docs](<https://typefully.com/docs/api>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `social_set_id` | path | `integer` | yes |  |
| `draft_id` | path | `integer` | yes |  |
| `platforms` | body | `unknown` | no | Each platform's configuration by name (x, linkedin, mastodon, threads, bluesky, substack, x\_article): `{ enabled, posts: [{ text }] }`. Only the platforms sent change. |
| `draft_title` | body | `string` | no | For internal organization only; not posted. |
| `scratchpad_text` | body | `string` | no | Plain text notes for the draft. |
| `tags` | body | `string[]` | no | Tag slugs (not names) that already exist in the social set. |

Returns `{ id: integer; social_set_id: integer; status: string; draft_title?: string; preview?: string; private_url: string; created_at: string; updated_at?: string }`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}` (hex) in `x-typefully-signature` after `sha256=`.
Timestamp in `x-typefully-timestamp` (checked for age).

Webhook endpoint: `<baseUrl>/webhooks/typefully`.
