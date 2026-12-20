# Recall.ai

Generated from [`src/catalogue/recallai.ts`](../../src/catalogue/recallai.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.recall.ai/reference/authentication>
- Import: `import { recallai } from '0-integrations/catalogue/recallai'`
- Categories: meetings
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `authorization` header as `Token {token}`; nothing to refresh or revoke.

| Field | Title | Entered by | Choices | Help |
|---|---|---|---|---|
| `apiHost` | Region | the user | `us-east-1.recall.ai`, `us-west-2.recall.ai`, `eu-central-1.recall.ai`, `ap-northeast-1.recall.ai` | The region your Recall.ai account is in (US East, US West, EU or Asia): each region has its own account and keys. |
| `apiKey` | API key | the user, secret |  | From the dashboard of your region, Developers, API keys. A key belongs to a user and reaches the whole workspace. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.recordings.list(…)`

`GET /api/v1/recording/` · [docs](<https://docs.recall.ai/reference/recording_list>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `bot_id` | query | `string` | no |
| `created_at_after` | query | `string` | no |
| `created_at_before` | query | `string` | no |
| `status_code` | query | `string` (`done`, `failed`, `paused`, `processing`) | no |

Yields `{ id: string; created_at: string; started_at?: string; completed_at?: string; expires_at?: string; status: { code: string; sub_code?: string; updated_at: string }; bot?: { id: string }; media_shortcuts: { transcript?: { id: string } } }`.

Paged (`nextUrl`), read with `for await`.

### `api.recordings.get(…)`

`GET /api/v1/recording/{id}/` · [docs](<https://docs.recall.ai/reference/recording_retrieve>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; created_at: string; started_at?: string; completed_at?: string; expires_at?: string; status: { code: string; sub_code?: string; updated_at: string }; bot?: { id: string }; media_shortcuts: { transcript?: { id: string } } }`.

### `api.transcripts.get(…)`

`GET /api/v1/transcript/{id}/` · [docs](<https://docs.recall.ai/reference/transcript_retrieve>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; created_at: string; status: { code: string; sub_code?: string; updated_at: string }; recording: { id: string }; data: { download_url?: string } }`.

## Webhook

Standard Webhooks: base64 secret (optional `whsec_` prefix).

Webhook endpoint: `<baseUrl>/webhooks/recallai`.
