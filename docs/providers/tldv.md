# tl;dv

Generated from [`src/catalogue/tldv.ts`](../../src/catalogue/tldv.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://doc.tldv.io/index.html>
- Import: `import { tldv } from '0-integrations/catalogue/tldv'`
- Categories: meetings
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://pasta.tldv.io/v1alpha1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `x-api-key` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | From Settings, Personal settings, API keys. It reads the meetings you can see whose organizer is on a Pro, Business or Enterprise plan (a meeting whose organizer is on the Free plan is not readable through the API), and it can import and upload meetings. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.meetings.list(…)`

`GET /meetings` · [docs](<https://doc.tldv.io/index.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `from` | query | `string` | no | Meetings from this date or date-time. |
| `to` | query | `string` | no | Meetings up to this date or date-time. |
| `limit` | query | `integer` | no | 50 by default, at most 100. |

Yields `{ id: string; name: string; happenedAt: string; duration: number }`.

Paged (`page`), read with `for await`.

### `api.meetings.get(…)`

`GET /meetings/{meetingId}` · [docs](<https://doc.tldv.io/index.html>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `meetingId` | path | `string` | yes |

Returns `{ id: string; name: string; happenedAt: string; duration: number }` (or `null` on 404).

### `api.transcripts.get(…)`

`GET /meetings/{meetingId}/transcript` · [docs](<https://doc.tldv.io/index.html>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `meetingId` | path | `string` | yes |

Returns `{ id: string; meetingId: string; data: { speaker: string; text: string; startTime: number; endTime: number }[] }` (or `null` on 404).
