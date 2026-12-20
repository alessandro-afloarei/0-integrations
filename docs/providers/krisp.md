# Krisp

Generated from [`src/catalogue/krisp.ts`](../../src/catalogue/krisp.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://meeting-api-docs.krisp.ai/reference/get_me>
- Import: `import { krisp } from '0-integrations/catalogue/krisp'`
- Categories: meetings
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://meeting-api.krisp.ai/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | A personal API key from Settings, Integrations, API (krsp\_u\_…) with the Read scope. It acts as you, can expire after 90 days, and needs a paid plan (Core, Advanced or Trial). |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.meetings.list(…)`

`GET /meetings` · [docs](<https://meeting-api-docs.krisp.ai/reference/get_meetings>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ownership` | query | `string` (`all`, `mine`, `shared`) | no | all by default. |
| `from` | query | `string` | no |  |
| `to` | query | `string` | no |  |
| `limit` | query | `integer` | no | 20 by default, at most 100. |

Yields `{ id: string; title?: string; started_at?: string; duration?: integer; status?: string; source?: string; ownership?: string; transcript?: unknown }`.

Paged (`cursor`), read with `for await`.

### `api.meetings.get(…)`

`GET /meetings/{id}` · [docs](<https://meeting-api-docs.krisp.ai/reference/get_meetings-id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes |  |
| `fields` | query | `string` | no | Comma-separated; transcript and notes come only when named. |

Returns `{ id: string; title?: string; started_at?: string; duration?: integer; status?: string; source?: string; ownership?: string; transcript?: unknown }` (or `null` on 404).

## Webhook

Header `authorization` matches the shared secret.

Webhook endpoint: `<baseUrl>/webhooks/krisp`.
