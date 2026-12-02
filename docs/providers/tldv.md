# tl;dv

Generated from [`src/catalogue/tldv.ts`](../../src/catalogue/tldv.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `tldv`, imported from `0-integrations/catalogue/tldv`
- Categories: meetings
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://doc.tldv.io/index.html
- Base URL: `https://pasta.tldv.io/v1alpha1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | From Settings, Personal settings, API keys. It reads the meetings you can see whose organizer is on a Pro, Business or Enterprise plan (a meeting whose organizer is on the Free plan is not readable through the API), and it can import and upload meetings. |

```ts
import { tldv } from '0-integrations/catalogue/tldv';

// In integrations({ ... }):
entries: [tldv],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/tldv.
const api = await app.open(tldv, connectionId, owner);
const answer = await api?.meetings.list();
```

## Operations

A key ending in `?` may be missing or null.

### `meetings.list`

`GET /meetings` · [docs](https://doc.tldv.io/index.html)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `from` | query | a string | no | Meetings from this date or date-time. |
| `to` | query | a string | no | Meetings up to this date or date-time. |
| `limit` | query | an integer | no | 50 by default, at most 100. |

Returns an object with `results` (a list, each an object with `id` (a string), `name` (a string), `happenedAt` (a string), `duration` (a number)).

Paged (`page`): a walk reads the records at `results`.

### `meetings.get`

`GET /meetings/{meetingId}` · [docs](https://doc.tldv.io/index.html)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `meetingId` | path | a string | yes |  |

Returns an object with `id` (a string), `name` (a string), `happenedAt` (a string), `duration` (a number), or null when it is not found.

### `transcripts.get`

`GET /meetings/{meetingId}/transcript` · [docs](https://doc.tldv.io/index.html)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `meetingId` | path | a string | yes |  |

Returns an object with `id` (a string), `meetingId` (a string), `data` (a list, each an object with `speaker` (a string), `text` (a string), `startTime` (a number), `endTime` (a number)), or null when it is not found.
