# Jiminny

Generated from [`src/catalogue/jiminny.ts`](../../src/catalogue/jiminny.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `jiminny`, imported from `0-integrations/catalogue/jiminny`
- Categories: meetings
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://jiminny.github.io/customer-api-docs/swagger.yaml
- Base URL: `https://{apiHost}/customer/api/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Region | the person | `app.jiminny.com` | `app.jiminny.com`, `app.jiminny.eu` | Where your organization lives: app.jiminny.com for the US, app.jiminny.eu for the EU. |
| `apiKey` | API key | the person, secret |  |  | From Settings, Organization Settings, Integrations, the API Key section (admins and owners only). The key belongs to the organization: it reads all its conversations but private ones, with their transcripts, summaries, action items, scorecards, comments and coaching feedback, its users, and its AI reports (which can include private conversations their creator could see), and it can upload activities and add or delete webhooks. Regenerating it stops the old key. |

```ts
import { jiminny } from '0-integrations/catalogue/jiminny';

// In integrations({ ... }):
entries: [jiminny],

// The person's form posts { secret: { apiKey }, values: { apiHost } } to https://app.example.com/api/integrations/connect/jiminny.
const api = await app.open(jiminny, connectionId, owner);
const answer = await api?.activities.list();
```

## Operations

A key ending in `?` may be missing or null.

### `activities.list`

`GET /getActivities` · [docs](https://jiminny.github.io/customer-api-docs/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `fromDate` | query | a string | no | Activities after this UTC date-time, before toDate; a range of less than six months. |
| `toDate` | query | a string | no | Activities until this UTC date-time, not in the future. |
| `updatedFrom` | query | a string | no | Activities updated after this UTC date-time; a range of less than six months. |
| `updatedTo` | query | a string | no | Activities updated until this UTC date-time; now by default. |
| `pageSize` | query | an integer | no | 500 by default, from 1 to 500. |

Give every argument of at least one set: `fromDate` and `toDate`; or `updatedFrom`; or `updatedTo`.

Returns an object with `results` (a list, each an object with `id` (a string), `type` (a string), `status` (a string), `title?` (a string), `duration?` (an integer), `actualStartTime?` (a string), `actualEndTime?` (a string), `updatedAt?` (a string)).

Paged (`page`): a walk reads the records at `results`.

### `activities.get`

`GET /getActivity` · [docs](https://jiminny.github.io/customer-api-docs/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `activityId` | query | a string | yes |  |

Returns an object with `id` (a string), `type` (a string), `status` (a string), `title?` (a string), `duration?` (an integer), `actualStartTime?` (a string), `actualEndTime?` (a string), `updatedAt?` (a string), or null when it is not found.

### `transcriptions.get`

`GET /getTranscription` · [docs](https://jiminny.github.io/customer-api-docs/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `activityId` | query | a string | yes |  |

Returns a list, each an object with `startsAt?` (a number), `endsAt?` (a number), `transcript?` (a string), `username?` (a string), or null when it is not found.
