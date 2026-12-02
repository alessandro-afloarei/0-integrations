# Crisp

Generated from [`src/catalogue/crisp.ts`](../../src/catalogue/crisp.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `crisp`, imported from `0-integrations/catalogue/crisp`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.crisp.chat/guides/rest-api/authentication/website-token/
- Base URL: `https://api.crisp.chat/v1/website/{websiteId}`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `websiteId` | Website ID | the person |  |  | Your workspace identifier, in Settings, Workspace Settings, Setup Instructions. |
| `tokenIdentifier` | Token identifier | the person |  |  |  |
| `tokenKey` | Token key | the person, secret |  |  | For your own Crisp workspace: a workspace owner generates the website token in Settings, Workspace Settings, Advanced configuration; it is shown once. |

```ts
import { crisp } from '0-integrations/catalogue/crisp';

// In integrations({ ... }):
entries: [crisp],

// The person's form posts { secret: { tokenKey }, values: { websiteId, tokenIdentifier } } to https://app.example.com/api/integrations/connect/crisp.
const api = await app.open(crisp, connectionId, owner);
const answer = await api?.conversations.list({ page_number: … });
```

## Operations

A key ending in `?` may be missing or null.

### `conversations.list`

`GET /conversations/{page_number}` · [docs](https://docs.crisp.chat/references/rest-api/v1/#list-conversations)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_number` | path | a string | yes | The page number to read. |
| `per_page` | query | a string | no | The page size, from 20 to 50, 20 by default. |
| `search_query` | query | a string | no |  |
| `search_type` | query | a string, one of `text`, `segment`, `filter` | no |  |
| `filter_unread` | query | a string, one of `0`, `1` | no |  |
| `filter_resolved` | query | a string, one of `0`, `1` | no |  |
| `filter_not_resolved` | query | a string, one of `0`, `1` | no |  |

Returns an object with `data` (a list, each an object with `session_id` (a string), `state?` (a string), `people_id?` (a string), `inbox_id?` (a string), `created_at?` (a number), `updated_at?` (a number), `meta?` (an object with `nickname?` (a string), `email?` (a string), `subject?` (a string)), `assigned?` (an object with `user_id?` (a string))).

### `conversations.get`

`GET /conversation/{session_id}` · [docs](https://docs.crisp.chat/references/rest-api/v1/#get-a-conversation)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `session_id` | path | a string | yes |  |

Returns an object with `data` (an object with `session_id` (a string), `state?` (a string), `people_id?` (a string), `inbox_id?` (a string), `created_at?` (a number), `updated_at?` (a number), `meta?` (an object with `nickname?` (a string), `email?` (a string), `subject?` (a string)), `assigned?` (an object with `user_id?` (a string))), or null when it is not found.

### `conversations.create`

`POST /conversation` · [docs](https://docs.crisp.chat/references/rest-api/v1/#create-a-new-conversation)

Returns an object with `data` (an object with `session_id` (a string)).

### `conversations.update`

`PATCH /conversation/{session_id}/state` · [docs](https://docs.crisp.chat/references/rest-api/v1/#change-conversation-state)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `session_id` | path | a string | yes |  |
| `state` | body | a string, one of `pending`, `unresolved`, `resolved` | yes |  |

Returns the answer as the provider sends it: the entry declares no shape.

### `messages.list`

`GET /conversation/{session_id}/messages` · [docs](https://docs.crisp.chat/references/rest-api/v1/#get-messages-in-conversation)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `session_id` | path | a string | yes |  |
| `timestamp_before` | query | a string | no | The batch ends before this timestamp: pages towards older messages. |

Returns an object with `data` (a list, each an object with `fingerprint` (a number), `type?` (a string), `from?` (a string), `origin?` (a string), `content?` (any JSON value), `timestamp?` (a number), `session_id?` (a string), `user?` (an object with `nickname?` (a string))).

### `messages.create`

`POST /conversation/{session_id}/message` · [docs](https://docs.crisp.chat/references/rest-api/v1/#send-a-message-in-conversation)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `session_id` | path | a string | yes |  |
| `type` | body | a string, one of `text`, `note` | yes | `note` is a private note: visible to the team, never to the customer. |
| `from` | body | `operator` | yes | operator: your team sends it. |
| `origin` | body | a string | yes | `chat`, `email` or `urn:` and a channel. |
| `content` | body | a string | yes |  |
| `stealth` | body | a boolean | no | true does not send the message to the other party. |

Returns an object with `data` (an object with `fingerprint?` (a number)).

### `people.list`

`GET /people/profiles/{page_number}` · [docs](https://docs.crisp.chat/references/rest-api/v1/#list-people-profiles)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_number` | path | a string | yes | The page number to read. |
| `per_page` | query | a string | no | The page size, from 20 to 50, 20 by default. |
| `search_text` | query | a string | no |  |

Returns an object with `data` (a list, each an object with `people_id` (a string), `email?` (a string), `person?` (an object with `nickname?` (a string), `phone?` (a string)), `company?` (an object with `name?` (a string)), `created_at?` (a number), `updated_at?` (a number)).
