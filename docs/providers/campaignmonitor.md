# Campaign Monitor

Generated from [`src/catalogue/campaignmonitor.ts`](../../src/catalogue/campaignmonitor.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `campaignmonitor`, imported from `0-integrations/catalogue/campaignmonitor`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://www.campaignmonitor.com/api/v3-3/getting-started/
- Base URL: `https://api.createsend.com/api/v3.3`

## Sign-in

### OAuth 2

The person consents at `https://api.createsend.com/oauth`; the code is exchanged at `https://api.createsend.com/oauth/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | From Account settings, API keys. Campaign Monitor prefers OAuth for an integration used by others, which connects with the OAuth 2 sign-in. |

- Scopes asked: `ManageLists`, `ImportSubscribers`, `ViewReports`, `CreateCampaigns`.
- Refresh: a grant with a refresh token is refreshed at `https://api.createsend.com/oauth/token`.
- Revoke: none declared.

```ts
import { campaignmonitor } from '0-integrations/catalogue/campaignmonitor';

// In integrations({ ... }):
entries: [campaignmonitor],
oauth: { campaignmonitor: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/campaignmonitor; the person starts with a form posted to https://app.example.com/api/integrations/connect/campaignmonitor.
const api = await app.open(campaignmonitor, connectionId, owner);
const answer = await api?.lists.list({ clientid: … });
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | From Account settings, API keys. Campaign Monitor prefers OAuth for an integration used by others, which connects with the OAuth 2 sign-in. |

```ts
import { campaignmonitor } from '0-integrations/catalogue/campaignmonitor';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(campaignmonitor, 'key')],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/campaignmonitor.
const api = await app.open(campaignmonitor, connectionId, owner);
const answer = await api?.lists.list({ clientid: … });
```

## Operations

A key ending in `?` may be missing or null.

### `lists.list`

`GET /clients/{clientid}/lists.json` · [docs](https://www.campaignmonitor.com/api/v3-3/clients/#getting-subscriber-lists)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `clientid` | path | a string | yes | A client's ClientID, from GET /clients.json. |

Returns a list, each an object with `ListID` (a string), `Name?` (a string).

### `subscribers.list`

`GET /lists/{listid}/active.json` · [docs](https://www.campaignmonitor.com/api/v3-3/lists/#active-subscribers-2)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `listid` | path | a string | yes |  |
| `pagesize` | query | an integer | no | 1000 by default. |

Returns an object with `Results` (a list, each an object with `EmailAddress` (a string), `Name?` (a string), `Date?` (a string), `ListJoinedDate?` (a string), `State?` (a string), `CustomFields?` (any JSON value)).

Paged (`page`): a walk reads the records at `Results`.

### `subscribers.get`

`GET /subscribers/{listid}.json` · [docs](https://www.campaignmonitor.com/api/v3-3/subscribers/#getting-a-subscribers-details)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `listid` | path | a string | yes |  |
| `email` | query | a string | yes | A subscriber not in the list is an error with detail 203. |

Returns an object with `EmailAddress` (a string), `Name?` (a string), `Date?` (a string), `ListJoinedDate?` (a string), `State?` (a string), `CustomFields?` (any JSON value).

### `subscribers.create`

`POST /subscribers/{listid}.json` · [docs](https://www.campaignmonitor.com/api/v3-3/subscribers/#adding-a-subscriber)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `listid` | path | a string | yes |  |
| `EmailAddress` | body | a string | yes |  |
| `Name` | body | a string | no |  |
| `MobileNumber` | body | a string | no |  |
| `CustomFields` | body | a list, each an object with `Key` (a string), `Value` (a string) | no |  |
| `ConsentToTrack` | body | a string | yes | Yes, No or Unchanged: whether opens and clicks may be tracked (a call without it is refused, code 214). |

Returns a string.

### `subscribers.update`

`PUT /subscribers/{listid}.json` · [docs](https://www.campaignmonitor.com/api/v3-3/subscribers/#updating-a-subscriber)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `listid` | path | a string | yes |  |
| `email` | query | a string | yes | The subscriber's current email address. |
| `EmailAddress` | body | a string | no | A new email address. |
| `Name` | body | a string | no |  |
| `MobileNumber` | body | a string | no |  |
| `CustomFields` | body | a list, each an object with `Key` (a string), `Value` (a string) | no |  |
| `ConsentToTrack` | body | a string | yes | Yes, No or Unchanged: whether opens and clicks may be tracked (a call without it is refused, code 214). |

Returns the answer as the provider sends it: the entry declares no shape.

### `campaigns.list`

`GET /clients/{clientid}/campaigns.json` · [docs](https://www.campaignmonitor.com/api/v3-3/clients/#getting-sent-campaigns-2)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `clientid` | path | a string | yes | A client's ClientID, from GET /clients.json. |
| `pagesize` | query | an integer | no | 1000 by default. |

Returns an object with `Results` (a list, each an object with `CampaignID` (a string), `Name?` (a string), `Subject?` (a string), `SentDate?` (a string), `TotalRecipients?` (an integer), `WebVersionURL?` (a string)).

Paged (`page`): a walk reads the records at `Results`.

### `campaigns.create`

`POST /campaigns/{clientid}.json` · [docs](https://www.campaignmonitor.com/api/v3-3/campaigns/#creating-draft-campaign)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `clientid` | path | a string | yes | A client's ClientID, from GET /clients.json. |
| `Name` | body | a string | yes |  |
| `Subject` | body | a string | yes |  |
| `FromName` | body | a string | yes |  |
| `FromEmail` | body | a string | yes |  |
| `ReplyTo` | body | a string | yes |  |
| `HtmlUrl` | body | a string | yes | The URL of the campaign's HTML content. |
| `ListIDs` | body | a list, each a string | no |  |
| `SegmentIDs` | body | a list, each a string | no | Sent instead of ListIDs. |

Give every argument of at least one set: `ListIDs`; or `SegmentIDs`.

Returns a string.
