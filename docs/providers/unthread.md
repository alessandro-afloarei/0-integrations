# Unthread

Generated from [`src/catalogue/unthread.ts`](../../src/catalogue/unthread.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.unthread.io/docs/api-reference>
- Id: `unthread`, imported from `0-integrations/catalogue/unthread`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.unthread.io/api`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call in the `x-api-key` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | Service account API key | the person, secret |  |  | A service account's key: project-scoped from Setup \> Service Accounts, or tenant-wide from Workspace Settings \> Service Accounts (platform admins and owners). It has the permissions you give the service account. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.conversations.list(…)`

`POST /conversations/list` · [docs](<https://docs.unthread.io/docs/api-reference#list-conversations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `where` | body | any JSON value | no | A list of `{ field, operator, value }` filters. |
| `order` | body | a list, each a string | no |  |
| `descending` | body | a boolean | no |  |
| `limit` | body | a number | no | At most 100 a page. |

Yields each record: an object with `id` (a string), `friendlyId?` (a number), `title?` (a string), `status?` (a string), `customerId?` (a string), `priority?` (a number), `createdAt?` (a string), `updatedAt?` (a string).

Paged (`cursor`), read with `for await`.

### `api.conversations.get(…)`

`GET /conversations/{conversationId}` · [docs](<https://docs.unthread.io/docs/api-reference#get-conversation-by-id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversationId` | path | a string | yes |  |

Returns an object with `id` (a string), `friendlyId?` (a number), `title?` (a string), `status?` (a string), `customerId?` (a string), `priority?` (a number), `createdAt?` (a string), `updatedAt?` (a string).

### `api.conversations.create(…)`

`POST /conversations` · [docs](<https://docs.unthread.io/docs/api-reference#create-conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `type` | body | a string, one of `triage`, `email`, `slack` | yes | `slack` talks to the customer in Slack, `email` by email replies; `triage` is internal only. |
| `markdown` | body | a string | yes |  |
| `status` | body | a string, one of `open`, `in_progress`, `on_hold`, `closed` | yes |  |
| `channelId` | body | a string | no | For `slack`: the channel; without it, a DM through the Unthread app. |
| `triageChannelId` | body | a string | no | Required when `type` is `triage`. |
| `emailInboxId` | body | a string | no | Required when `type` is `email`. |
| `onBehalfOf` | body | an object with `email?` (a string), `name?` (a string), `id?` (a string) | no | Required when `type` is `email`: the end user, by `email` or `id`. |
| `title` | body | a string | no |  |
| `priority` | body | an integer | no | 3, 5, 7 or 9. |
| `assignedToUserId` | body | a string | no |  |
| `customerId` | body | a string | no |  |
| `notes` | body | a string | no |  |

Returns an object with `id` (a string), `friendlyId?` (a number), `title?` (a string), `status?` (a string), `customerId?` (a string), `priority?` (a number), `createdAt?` (a string), `updatedAt?` (a string).

### `api.conversations.update(…)`

`PATCH /conversations/{conversationId}` · [docs](<https://docs.unthread.io/docs/api-reference#update-conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversationId` | path | a string | yes |  |
| `status` | body | a string, one of `open`, `in_progress`, `on_hold`, `closed` | no |  |
| `subStatusId` | body | a string | no |  |
| `title` | body | a string | no |  |
| `priority` | body | an integer | no | 3, 5, 7 or 9. |
| `assignedToUserId` | body | a string | no |  |
| `customerId` | body | a string | no |  |
| `notes` | body | a string | no |  |

Returns an object with `id` (a string), `friendlyId?` (a number), `title?` (a string), `status?` (a string), `customerId?` (a string), `priority?` (a number), `createdAt?` (a string), `updatedAt?` (a string).

### `api.messages.list(…)`

`POST /conversations/{conversationId}/messages/list` · [docs](<https://docs.unthread.io/docs/api-reference#list-messages-for-conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversationId` | path | a string | yes |  |
| `where` | body | any JSON value | no | A list of `{ field, operator, value }` filters. |
| `order` | body | a list, each a string | no |  |
| `descending` | body | a boolean | no |  |
| `limit` | body | a number | no | At most 100 a page. |

Yields each record: an object with `id` (a string), `ts?` (a string), `text?` (any JSON value), `userId?` (a string), `conversationId?` (a string), `threadTs?` (a string), `timestamp?` (a string).

Paged (`cursor`), read with `for await`.

### `api.messages.create(…)`

`POST /conversations/{conversationId}/messages` · [docs](<https://docs.unthread.io/docs/api-reference#create-message-in-conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversationId` | path | a string | yes |  |
| `body` | body | an object with `type` (a string), `value` (a string) | yes | `type` is `html` or `markdown`. Unthread also takes `blocks`, which this entry does not declare. |
| `isPrivateNote` | body | a boolean | no | Email and in-app chat conversations: a private note in the Slack thread, not sent to the customer. |
| `triageThreadTs` | body | a string | no | Posts to that triage thread instead of sending to the customer. |

Returns the answer as the provider sends it, or `null` when it is empty.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-unthread-signature` header.
Each delivery is deduped on the body's `eventId`; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/unthread`.
