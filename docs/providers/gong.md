# Gong

Generated from [`src/catalogue/gong.ts`](../../src/catalogue/gong.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://help.gong.io/apidocs/introduction>
- Id: `gong`, imported from `0-integrations/catalogue/gong`
- Categories: meetings
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call by HTTP Basic, user `{accessKey}` and password `{accessKeySecret}`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | API host | the person |  |  | Your company's Gong API host: Gong's API page in the Admin center shows your base URL for all API calls (a host such as company-17.api.gong.io). Copy its host exactly as that page shows it, without https://: the key and its secret go to the host typed here. |
| `accessKey` | Access key | the person |  |  | From the Admin center, Settings, API under Ecosystem, Get API key (tech admins, as their seat allows; any Gong plan). The key may be given an expiry and limited to trusted IP addresses: the app must call from one of them. |
| `accessKeySecret` | Access key secret | the person, secret |  |  | For your own Gong account: Gong's terms keep the service to your company's own use and benefit, and an app that other Gong customers install reaches their data with Gong's OAuth 2, which this connection does not offer. The key's secret, shown once. The key is the company's and is not limited by scope: it reads all your company's calls, transcripts, users, stats, settings, libraries and audit logs, and can add calls and recordings, upload CRM data, targets and digital interactions, remove the CRM integration and its data, change who can access calls and edit permission profiles, create, change and delete Gong meetings, add prospects to Engage flows, update tasks, run AI questions and briefs that spend Gong credits, and delete every call and email that references an email address or phone number. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.calls.list(…)`

`GET /v2/calls` · [docs](<https://help.gong.io/apidocs/list-all-calls>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `fromDateTime` | query | a string | yes | Calls that started on or after this ISO 8601 date-time. |
| `toDateTime` | query | a string | yes | Calls that started before this ISO 8601 date-time. |
| `workspaceId` | query | a string | no | One workspace; all of them by default. |

Yields each record: an object with `id` (a string), `title?` (a string), `scheduled?` (a string), `started?` (a string), `duration?` (an integer), `direction?` (a string), `system?` (a string), `workspaceId?` (a string).

Paged (`cursor`), read with `for await`.

### `api.calls.get(…)`

`GET /v2/calls/{id}` · [docs](<https://help.gong.io/apidocs/retrieve-data-for-a-specific-call>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `call` (an object with `id` (a string), `title?` (a string), `scheduled?` (a string), `started?` (a string), `duration?` (an integer), `direction?` (a string), `system?` (a string), `workspaceId?` (a string)).

### `api.transcripts.list(…)`

`POST /v2/calls/transcript` · [docs](<https://help.gong.io/apidocs/retrieve-transcripts-of-calls>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | body | an object with `fromDateTime?` (a string), `toDateTime?` (a string), `workspaceId?` (a string), `callIds?` (a list, each a string) | yes | callIds cannot be sent with workspaceId. |

Yields each record: an object with `callId` (a string), `transcript?` (a list, each an object with `speakerId?` (a string), `topic?` (a string), `sentences?` (a list, each an object with `start?` (an integer), `end?` (an integer), `text?` (a string))).

Paged (`cursor`), read with `for await`.
