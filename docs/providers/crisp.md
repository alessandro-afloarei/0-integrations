# Crisp

Generated from [`src/catalogue/crisp.ts`](../../src/catalogue/crisp.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.crisp.chat/guides/rest-api/authentication/website-token/>
- Import: `import { crisp } from '0-integrations/catalogue/crisp'`
- Categories: support
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.crisp.chat/v1/website/{websiteId}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{tokenIdentifier}` and password `{tokenKey}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `websiteId` | Website ID | the user | Your workspace identifier, in Settings, Workspace Settings, Setup Instructions. |
| `tokenIdentifier` | Token identifier | the user |  |
| `tokenKey` | Token key | the user, secret | For your own Crisp workspace: a workspace owner generates the website token in Settings, Workspace Settings, Advanced configuration; it is shown once. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.conversations.list(…)`

`GET /conversations/{page_number}` · [docs](<https://docs.crisp.chat/references/rest-api/v1/#list-conversations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_number` | path | `string` | yes | The page number to read. |
| `per_page` | query | `string` | no | The page size, from 20 to 50, 20 by default. |
| `search_query` | query | `string` | no |  |
| `search_type` | query | `string` (`text`, `segment`, `filter`) | no |  |
| `filter_unread` | query | `string` (`0`, `1`) | no |  |
| `filter_resolved` | query | `string` (`0`, `1`) | no |  |
| `filter_not_resolved` | query | `string` (`0`, `1`) | no |  |

Returns `{ data: { session_id: string; state?: string; people_id?: string; inbox_id?: string; created_at?: number; updated_at?: number; meta?: { nickname?: string; email?: string; subject?: string }; assigned?: { user_id?: string } }[] }`.

### `api.conversations.get(…)`

`GET /conversation/{session_id}` · [docs](<https://docs.crisp.chat/references/rest-api/v1/#get-a-conversation>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `session_id` | path | `string` | yes |

Returns `{ data: { session_id: string; state?: string; people_id?: string; inbox_id?: string; created_at?: number; updated_at?: number; meta?: { nickname?: string; email?: string; subject?: string }; assigned?: { user_id?: string } } }` (or `null` on 404).

### `api.conversations.create(…)`

`POST /conversation` · [docs](<https://docs.crisp.chat/references/rest-api/v1/#create-a-new-conversation>)

Returns `{ data: { session_id: string } }`.

### `api.conversations.update(…)`

`PATCH /conversation/{session_id}/state` · [docs](<https://docs.crisp.chat/references/rest-api/v1/#change-conversation-state>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `session_id` | path | `string` | yes |
| `state` | body | `string` (`pending`, `unresolved`, `resolved`) | yes |

Returns provider response as-is (or `null` when empty).

### `api.messages.list(…)`

`GET /conversation/{session_id}/messages` · [docs](<https://docs.crisp.chat/references/rest-api/v1/#get-messages-in-conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `session_id` | path | `string` | yes |  |
| `timestamp_before` | query | `string` | no | The batch ends before this timestamp: pages towards older messages. |

Returns `{ data: { fingerprint: number; type?: string; from?: string; origin?: string; content?: unknown; timestamp?: number; session_id?: string; user?: { nickname?: string } }[] }`.

### `api.messages.create(…)`

`POST /conversation/{session_id}/message` · [docs](<https://docs.crisp.chat/references/rest-api/v1/#send-a-message-in-conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `session_id` | path | `string` | yes |  |
| `type` | body | `string` (`text`, `note`) | yes | `note` is a private note: visible to the team, never to the customer. |
| `from` | body | `"operator"` | yes | operator: your team sends it. |
| `origin` | body | `string` | yes | `chat`, `email` or `urn:` and a channel. |
| `content` | body | `string` | yes |  |
| `stealth` | body | `boolean` | no | true does not send the message to the other party. |

Returns `{ data: { fingerprint?: number } }`.

### `api.people.list(…)`

`GET /people/profiles/{page_number}` · [docs](<https://docs.crisp.chat/references/rest-api/v1/#list-people-profiles>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_number` | path | `string` | yes | The page number to read. |
| `per_page` | query | `string` | no | The page size, from 20 to 50, 20 by default. |
| `search_text` | query | `string` | no |  |

Returns `{ data: { people_id: string; email?: string; person?: { nickname?: string; phone?: string }; company?: { name?: string }; created_at?: number; updated_at?: number }[] }`.
