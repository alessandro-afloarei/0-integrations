# tl;dv

Generated from [`src/catalogue/tldv.ts`](../../src/catalogue/tldv.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://doc.tldv.io/index.html>
- Id: `tldv`, imported from `0-integrations/catalogue/tldv`
- Categories: meetings
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://pasta.tldv.io/v1alpha1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call in the `x-api-key` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | From Settings, Personal settings, API keys. It reads the meetings you can see whose organizer is on a Pro, Business or Enterprise plan (a meeting whose organizer is on the Free plan is not readable through the API), and it can import and upload meetings. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.meetings.list(…)`

`GET /meetings` · [docs](<https://doc.tldv.io/index.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `from` | query | a string | no | Meetings from this date or date-time. |
| `to` | query | a string | no | Meetings up to this date or date-time. |
| `limit` | query | an integer | no | 50 by default, at most 100. |

Yields each record: an object with `id` (a string), `name` (a string), `happenedAt` (a string), `duration` (a number).

Paged (`page`), read with `for await`.

### `api.meetings.get(…)`

`GET /meetings/{meetingId}` · [docs](<https://doc.tldv.io/index.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `meetingId` | path | a string | yes |  |

Returns an object with `id` (a string), `name` (a string), `happenedAt` (a string), `duration` (a number), or `null` when it is not found.

### `api.transcripts.get(…)`

`GET /meetings/{meetingId}/transcript` · [docs](<https://doc.tldv.io/index.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `meetingId` | path | a string | yes |  |

Returns an object with `id` (a string), `meetingId` (a string), `data` (a list, each an object with `speaker` (a string), `text` (a string), `startTime` (a number), `endTime` (a number)), or `null` when it is not found.
