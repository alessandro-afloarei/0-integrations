# Campaign Monitor

Generated from [`src/catalogue/campaignmonitor.ts`](../../src/catalogue/campaignmonitor.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://www.campaignmonitor.com/api/v3-3/getting-started/>
- Import: `import { campaignmonitor } from '0-integrations/catalogue/campaignmonitor'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.createsend.com/api/v3.3`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.campaignmonitor` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://api.createsend.com/oauth`; the code is exchanged at `https://api.createsend.com/oauth/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/campaignmonitor`.
- Scopes: `ManageLists`, `ImportSubscribers`, `ViewReports`, `CreateCampaigns`.
- Refresh: `https://api.createsend.com/oauth/token`.
- Revoke: none declared.

### Key

Use `signInWith(campaignmonitor, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call by HTTP Basic, user `{apiKey}` and password `x`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | From Account settings, API keys. Campaign Monitor prefers OAuth for an integration used by others, which connects with the OAuth 2 sign-in. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.lists.list(…)`

`GET /clients/{clientid}/lists.json` · [docs](<https://www.campaignmonitor.com/api/v3-3/clients/#getting-subscriber-lists>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `clientid` | path | `string` | yes | A client's ClientID, from GET /clients.json. |

Returns `{ ListID: string; Name?: string }[]`.

### `api.subscribers.list(…)`

`GET /lists/{listid}/active.json` · [docs](<https://www.campaignmonitor.com/api/v3-3/lists/#active-subscribers-2>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `listid` | path | `string` | yes |  |
| `pagesize` | query | `integer` | no | 1000 by default. |

Yields `{ EmailAddress: string; Name?: string; Date?: string; ListJoinedDate?: string; State?: string; CustomFields?: unknown }`.

Paged (`page`), read with `for await`.

### `api.subscribers.get(…)`

`GET /subscribers/{listid}.json` · [docs](<https://www.campaignmonitor.com/api/v3-3/subscribers/#getting-a-subscribers-details>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `listid` | path | `string` | yes |  |
| `email` | query | `string` | yes | A subscriber not in the list is an error with detail 203. |

Returns `{ EmailAddress: string; Name?: string; Date?: string; ListJoinedDate?: string; State?: string; CustomFields?: unknown }`.

### `api.subscribers.create(…)`

`POST /subscribers/{listid}.json` · [docs](<https://www.campaignmonitor.com/api/v3-3/subscribers/#adding-a-subscriber>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `listid` | path | `string` | yes |  |
| `EmailAddress` | body | `string` | yes |  |
| `Name` | body | `string` | no |  |
| `MobileNumber` | body | `string` | no |  |
| `CustomFields` | body | `{ Key: string; Value: string }[]` | no |  |
| `ConsentToTrack` | body | `string` | yes | Yes, No or Unchanged: whether opens and clicks may be tracked (a call without it is refused, code 214). |

Returns `string`.

### `api.subscribers.update(…)`

`PUT /subscribers/{listid}.json` · [docs](<https://www.campaignmonitor.com/api/v3-3/subscribers/#updating-a-subscriber>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `listid` | path | `string` | yes |  |
| `email` | query | `string` | yes | The subscriber's current email address. |
| `EmailAddress` | body | `string` | no | A new email address. |
| `Name` | body | `string` | no |  |
| `MobileNumber` | body | `string` | no |  |
| `CustomFields` | body | `{ Key: string; Value: string }[]` | no |  |
| `ConsentToTrack` | body | `string` | yes | Yes, No or Unchanged: whether opens and clicks may be tracked (a call without it is refused, code 214). |

Returns provider response as-is (or `null` when empty).

### `api.campaigns.list(…)`

`GET /clients/{clientid}/campaigns.json` · [docs](<https://www.campaignmonitor.com/api/v3-3/clients/#getting-sent-campaigns-2>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `clientid` | path | `string` | yes | A client's ClientID, from GET /clients.json. |
| `pagesize` | query | `integer` | no | 1000 by default. |

Yields `{ CampaignID: string; Name?: string; Subject?: string; SentDate?: string; TotalRecipients?: integer; WebVersionURL?: string }`.

Paged (`page`), read with `for await`.

### `api.campaigns.create(…)`

`POST /campaigns/{clientid}.json` · [docs](<https://www.campaignmonitor.com/api/v3-3/campaigns/#creating-draft-campaign>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `clientid` | path | `string` | yes | A client's ClientID, from GET /clients.json. |
| `Name` | body | `string` | yes |  |
| `Subject` | body | `string` | yes |  |
| `FromName` | body | `string` | yes |  |
| `FromEmail` | body | `string` | yes |  |
| `ReplyTo` | body | `string` | yes |  |
| `HtmlUrl` | body | `string` | yes | The URL of the campaign's HTML content. |
| `ListIDs` | body | `string[]` | no |  |
| `SegmentIDs` | body | `string[]` | no | Sent instead of ListIDs. |

Require at least one set: `ListIDs`; or `SegmentIDs`.

Returns `string`.
