# Fellow

Generated from [`src/catalogue/fellow.ts`](../../src/catalogue/fellow.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.fellow.ai/reference/authentication-1>
- Import: `import { fellow } from '0-integrations/catalogue/fellow'`
- Categories: meetings
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{subdomain}.fellow.app`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `x-api-key` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `subdomain` | Workspace subdomain | the user | The part of your Fellow address before .fellow.app. |
| `apiKey` | API key | the user, secret | From User settings, Developer tools; it reads what you can see in Fellow. The Developer API needs a paid plan, and a workspace admin enables it. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.recordings.list(…)`

`POST /api/v1/recordings` · [docs](<https://developers.fellow.ai/reference/apps_developer_api_api_get_recordings>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pagination` | body | `{ page_size?: integer }` | no | page\_size: 20 by default, 1 to 50. |
| `filters` | body | `{ event_guid?: string; created_at_start?: string; created_at_end?: string; updated_at_start?: string; updated_at_end?: string; channel_id?: string; title?: string }` | no |  |
| `include` | body | `{ transcript?: boolean; ai_notes?: boolean }` | no |  |

Yields `{ id: string; title?: string; created_at?: string; updated_at?: string; started_at?: string; ended_at?: string; note_id?: string; transcript?: unknown }`.

Paged (`cursor`), read with `for await`.

### `api.recordings.get(…)`

`GET /api/v1/recording/{recording_id}` · [docs](<https://developers.fellow.ai/reference/apps_developer_api_api_get_recording_by_id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `recording_id` | path | `string` | yes |

Returns `{ recording: { id: string; title?: string; created_at?: string; updated_at?: string; started_at?: string; ended_at?: string; note_id?: string; transcript?: unknown } }` (or `null` on 404).

## Webhook

Standard Webhooks: base64 secret (optional `whsec_` prefix).
Deduped on `svix-id`; deliveries without it are not deduped.
Handshake when the body's `type` is `url_verification` echoes body `challenge` as text (unsigned).

Webhook endpoint: `<baseUrl>/webhooks/fellow`.
