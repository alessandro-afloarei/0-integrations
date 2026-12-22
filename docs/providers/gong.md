# Gong

Generated from [`src/catalogue/gong.ts`](../../src/catalogue/gong.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://help.gong.io/apidocs/introduction>
- Import: `import { gong } from '0-integrations/catalogue/gong'`
- Categories: meetings
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{accessKey}` and password `{accessKeySecret}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `host` | API host | the user | Your company's Gong API host: Gong's API page in the Admin center shows your base URL for all API calls (a host such as company-17.api.gong.io). Copy its host exactly as that page shows it, without https://: the key and its secret go to the host typed here. |
| `accessKey` | Access key | the user | From the Admin center, Settings, API under Ecosystem, Get API key (tech admins, as their seat allows; any Gong plan). The key may be given an expiry and limited to trusted IP addresses: the app must call from one of them. |
| `accessKeySecret` | Access key secret | the user, secret | For your own Gong account: Gong's terms keep the service to your company's own use and benefit, and an app that other Gong customers install reaches their data with Gong's OAuth 2, which this connection does not offer. The key's secret, shown once. The key is the company's and is not limited by scope: it reads all your company's calls, transcripts, users, stats, settings, libraries and audit logs, and can add calls and recordings, upload CRM data, targets and digital interactions, remove the CRM integration and its data, change who can access calls and edit permission profiles, create, change and delete Gong meetings, add prospects to Engage flows, update tasks, run AI questions and briefs that spend Gong credits, and delete every call and email that references an email address or phone number. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.calls.list(…)`

`GET /v2/calls` · [docs](<https://help.gong.io/apidocs/list-all-calls>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `fromDateTime` | query | `string` | yes | Calls that started on or after this ISO 8601 date-time. |
| `toDateTime` | query | `string` | yes | Calls that started before this ISO 8601 date-time. |
| `workspaceId` | query | `string` | no | One workspace; all of them by default. |

Yields `{ id: string; title?: string; scheduled?: string; started?: string; duration?: integer; direction?: string; system?: string; workspaceId?: string }`.

Paged (`cursor`), read with `for await`.

### `api.calls.get(…)`

`GET /v2/calls/{id}` · [docs](<https://help.gong.io/apidocs/retrieve-data-for-a-specific-call>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ call: { id: string; title?: string; scheduled?: string; started?: string; duration?: integer; direction?: string; system?: string; workspaceId?: string } }`.

### `api.transcripts.list(…)`

`POST /v2/calls/transcript` · [docs](<https://help.gong.io/apidocs/retrieve-transcripts-of-calls>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | body | `{ fromDateTime?: string; toDateTime?: string; workspaceId?: string; callIds?: string[] }` | yes | callIds cannot be sent with workspaceId. |

Yields `{ callId: string; transcript?: { speakerId?: string; topic?: string; sentences?: { start?: integer; end?: integer; text?: string }[] }[] }`.

Paged (`cursor`), read with `for await`.
