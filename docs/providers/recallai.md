# Recall.ai

Generated from [`src/catalogue/recallai.ts`](../../src/catalogue/recallai.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `recallai`, imported from `0-integrations/catalogue/recallai`
- Categories: meetings
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.recall.ai/reference/authentication
- Base URL: `https://{apiHost}`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Region | the person |  | `us-east-1.recall.ai`, `us-west-2.recall.ai`, `eu-central-1.recall.ai`, `ap-northeast-1.recall.ai` | The region your Recall.ai account is in (US East, US West, EU or Asia): each region has its own account and keys. |
| `apiKey` | API key | the person, secret |  |  | From the dashboard of your region, Developers, API keys. A key belongs to a user and reaches the whole workspace. |

```ts
import { recallai } from '0-integrations/catalogue/recallai';

// In integrations({ ... }):
entries: [recallai],

// The person's form posts { secret: { apiKey }, values: { apiHost } } to https://app.example.com/api/integrations/connect/recallai.
const api = await app.open(recallai, connectionId, owner);
const answer = await api?.recordings.list();
```

## Operations

A key ending in `?` may be missing or null.

### `recordings.list`

`GET /api/v1/recording/` · [docs](https://docs.recall.ai/reference/recording_list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `bot_id` | query | a string | no |  |
| `created_at_after` | query | a string | no |  |
| `created_at_before` | query | a string | no |  |
| `status_code` | query | a string, one of `done`, `failed`, `paused`, `processing` | no |  |

Returns an object with `results` (a list, each an object with `id` (a string), `created_at` (a string), `started_at?` (a string), `completed_at?` (a string), `expires_at?` (a string), `status` (an object with `code` (a string), `sub_code?` (a string), `updated_at` (a string)), `bot?` (an object with `id` (a string)), `media_shortcuts` (an object with `transcript?` (an object with `id` (a string)))).

Paged (`nextUrl`): a walk reads the records at `results`.

### `recordings.get`

`GET /api/v1/recording/{id}/` · [docs](https://docs.recall.ai/reference/recording_retrieve)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `created_at` (a string), `started_at?` (a string), `completed_at?` (a string), `expires_at?` (a string), `status` (an object with `code` (a string), `sub_code?` (a string), `updated_at` (a string)), `bot?` (an object with `id` (a string)), `media_shortcuts` (an object with `transcript?` (an object with `id` (a string))).

### `transcripts.get`

`GET /api/v1/transcript/{id}/` · [docs](https://docs.recall.ai/reference/transcript_retrieve)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `created_at` (a string), `status` (an object with `code` (a string), `sub_code?` (a string), `updated_at` (a string)), `recording` (an object with `id` (a string)), `data` (an object with `download_url?` (a string)).

## Webhook

Standard Webhooks: the secret base64, after an optional `whsec_`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/recallai` once `webhooks: { secrets: { recallai: secret } }` holds the secret.
