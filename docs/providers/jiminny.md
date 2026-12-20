# Jiminny

Generated from [`src/catalogue/jiminny.ts`](../../src/catalogue/jiminny.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://jiminny.github.io/customer-api-docs/swagger.yaml>
- Import: `import { jiminny } from '0-integrations/catalogue/jiminny'`
- Categories: meetings
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}/customer/api/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Region | the user | `app.jiminny.com` | `app.jiminny.com`, `app.jiminny.eu` | Where your organization lives: app.jiminny.com for the US, app.jiminny.eu for the EU. |
| `apiKey` | API key | the user, secret |  |  | From Settings, Organization Settings, Integrations, the API Key section (admins and owners only). The key belongs to the organization: it reads all its conversations but private ones, with their transcripts, summaries, action items, scorecards, comments and coaching feedback, its users, and its AI reports (which can include private conversations their creator could see), and it can upload activities and add or delete webhooks. Regenerating it stops the old key. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.activities.list(…)`

`GET /getActivities` · [docs](<https://jiminny.github.io/customer-api-docs/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `fromDate` | query | `string` | no | Activities after this UTC date-time, before toDate; a range of less than six months. |
| `toDate` | query | `string` | no | Activities until this UTC date-time, not in the future. |
| `updatedFrom` | query | `string` | no | Activities updated after this UTC date-time; a range of less than six months. |
| `updatedTo` | query | `string` | no | Activities updated until this UTC date-time; now by default. |
| `pageSize` | query | `integer` | no | 500 by default, from 1 to 500. |

Require at least one set: `fromDate` and `toDate`; or `updatedFrom`; or `updatedTo`.

Yields `{ id: string; type: string; status: string; title?: string; duration?: integer; actualStartTime?: string; actualEndTime?: string; updatedAt?: string }`.

Paged (`page`), read with `for await`.

### `api.activities.get(…)`

`GET /getActivity` · [docs](<https://jiminny.github.io/customer-api-docs/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `activityId` | query | `string` | yes |

Returns `{ id: string; type: string; status: string; title?: string; duration?: integer; actualStartTime?: string; actualEndTime?: string; updatedAt?: string }` (or `null` on 404).

### `api.transcriptions.get(…)`

`GET /getTranscription` · [docs](<https://jiminny.github.io/customer-api-docs/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `activityId` | query | `string` | yes |

Returns `{ startsAt?: number; endsAt?: number; transcript?: string; username?: string }[]` (or `null` on 404).
