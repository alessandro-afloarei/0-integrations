# Helpwise

Generated from [`src/catalogue/helpwise.ts`](../../src/catalogue/helpwise.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://helpwise.io/developers/>
- Import: `import { helpwise } from '0-integrations/catalogue/helpwise'`
- Categories: support
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://apis.helpwise.io`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{apiKey}` and password `{apiSecret}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user | API access is on Helpwise's Premium and Advanced plans. The key is on the Settings page, API section, with its secret. |
| `apiSecret` | API secret | the user, secret | The secret shown beside the API key on Helpwise's Settings page, API section. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.conversations.list(…)`

`GET /conversations` · [docs](<https://helpwise.io/developers/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `inboxIds[]` | query | `integer` | yes | An inbox's id (its mailbox id). |
| `labelId` | query | `integer` | no | 14 All, 0 Assigned, 10 Unassigned, 11 Starred, 9 Snoozed, 2 Draft, 1 Sent, 7 Closed, 8 Spam, 5 Trash, 6 Scheduled. |
| `limit` | query | `integer` | no |  |

Yields `{ id: integer; inboxId?: integer; subject?: string; ticketNumber?: integer; isArchived?: boolean; tags?: { id?: integer; name?: string }[]; snippet?: string; date?: string }`.

Paged (`cursor`), read with `for await`.

### `api.conversations.get(…)`

`GET /inboxes/{inboxId}/conversations/{conversationId}` · [docs](<https://helpwise.io/developers/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `inboxId` | path | `integer` | yes |  |
| `conversationId` | path | `integer` | yes |  |
| `labelId` | query | `integer` | no | 14 All, 0 Assigned, 10 Unassigned, 11 Starred, 9 Snoozed, 2 Draft, 1 Sent, 7 Closed, 8 Spam, 5 Trash, 6 Scheduled. |
| `pageToken` | query | `string` | no | The answer's nextPageToken: the next page of the messages. |
| `limit` | query | `integer` | no | How many messages. |

Returns `{ id: integer; inboxId?: integer; subject?: string; ticketNumber?: integer; isArchived?: boolean; tags?: { id?: integer; name?: string }[]; items?: unknown; nextPageToken?: string }`.

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://helpwise.io/developers/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 50 by default. |
| `offset` | query | `integer` | no |  |

Returns `{ nextPage?: boolean; results: { id: integer; firstname?: string; lastname?: string; emails?: string[]; phones?: unknown; company?: string; jobTitle?: string }[] }`.

### `api.contacts.search(…)`

`GET /contacts/search` · [docs](<https://helpwise.io/developers/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `term` | query | `string` | no |  |
| `limit` | query | `integer` | no | 50 by default. |
| `offset` | query | `integer` | no |  |

Returns `{ nextPage?: boolean; result: { id: integer; firstname?: string; lastname?: string; emails?: string[]; phones?: unknown; company?: string; jobTitle?: string }[] }`.
