# Typefully

Generated from [`src/catalogue/typefully.ts`](../../src/catalogue/typefully.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `typefully`, imported from `0-integrations/catalogue/typefully`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://typefully.com/docs/api
- Base URL: `https://api.typefully.com`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Typefully account, from Settings → API: Typefully meant its API for personal automations and workflows. The key has the permissions of the user who made it; creating and editing drafts needs write access to the social set, and an account that is paused or needs a paid plan cannot create them. |

```ts
import { typefully } from '0-integrations/catalogue/typefully';

// In integrations({ ... }):
entries: [typefully],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/typefully.
const api = await app.open(typefully, connectionId, owner);
const answer = await api?.socialSets.list();
```

## Operations

A key ending in `?` may be missing or null.

### `socialSets.list`

`GET /v2/social-sets` · [docs](https://typefully.com/docs/api)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 10 by default, at most 50. |

Returns an object with `results` (a list, each an object with `id` (an integer), `name` (a string), `username` (a string), `profile_image_url?` (a string), `team?` (any JSON value)).

Paged (`offset`): a walk reads the records at `results`.

### `drafts.list`

`GET /v2/social-sets/{social_set_id}/drafts` · [docs](https://typefully.com/docs/api)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `social_set_id` | path | an integer | yes |  |
| `status` | query | a string, one of `draft`, `published`, `scheduled`, `planned`, `error`, `publishing` | no |  |
| `order_by` | query | a string, one of `created_at`, `-created_at`, `updated_at`, `-updated_at`, `scheduled_date`, `-scheduled_date`, `published_at`, `-published_at` | no |  |
| `limit` | query | an integer | no | 10 by default, at most 50. |

Returns an object with `results` (a list, each an object with `id` (an integer), `social_set_id` (an integer), `status` (a string), `draft_title?` (a string), `preview?` (a string), `private_url` (a string), `created_at` (a string), `updated_at?` (a string)).

Paged (`offset`): a walk reads the records at `results`.

### `drafts.get`

`GET /v2/social-sets/{social_set_id}/drafts/{draft_id}` · [docs](https://typefully.com/docs/api)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `social_set_id` | path | an integer | yes |  |
| `draft_id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `social_set_id` (an integer), `status` (a string), `draft_title?` (a string), `preview?` (a string), `private_url` (a string), `created_at` (a string), `updated_at?` (a string), or null when it is not found.

### `drafts.create`

`POST /v2/social-sets/{social_set_id}/drafts` · [docs](https://typefully.com/docs/api)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `social_set_id` | path | an integer | yes |  |
| `platforms` | body | any JSON value | yes | Each platform's configuration by name (x, linkedin, mastodon, threads, bluesky, substack, x_article): `{ enabled, posts: [{ text }] }`. |
| `draft_title` | body | a string | no | For internal organization only; not posted. |
| `scratchpad_text` | body | a string | no | Plain text notes for the draft. |
| `tags` | body | a list, each a string | no | Tag slugs (not names) that already exist in the social set. |

Returns an object with `id` (an integer), `social_set_id` (an integer), `status` (a string), `draft_title?` (a string), `preview?` (a string), `private_url` (a string), `created_at` (a string), `updated_at?` (a string).

### `drafts.update`

`PATCH /v2/social-sets/{social_set_id}/drafts/{draft_id}` · [docs](https://typefully.com/docs/api)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `social_set_id` | path | an integer | yes |  |
| `draft_id` | path | an integer | yes |  |
| `platforms` | body | any JSON value | no | Each platform's configuration by name (x, linkedin, mastodon, threads, bluesky, substack, x_article): `{ enabled, posts: [{ text }] }`. Only the platforms sent change. |
| `draft_title` | body | a string | no | For internal organization only; not posted. |
| `scratchpad_text` | body | a string | no | Plain text notes for the draft. |
| `tags` | body | a list, each a string | no | Tag slugs (not names) that already exist in the social set. |

Returns an object with `id` (an integer), `social_set_id` (an integer), `status` (a string), `draft_title?` (a string), `preview?` (a string), `private_url` (a string), `created_at` (a string), `updated_at?` (a string).

## Webhook

HMAC-SHA256 of `{timestamp}.{body}`, hex, in the `x-typefully-signature` header after `sha256=`.
The timestamp, in the `x-typefully-timestamp` header, is checked for age.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/typefully` once `webhooks: { secrets: { typefully: secret } }` holds the secret.
