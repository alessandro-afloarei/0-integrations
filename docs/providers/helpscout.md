# Help Scout

Generated from [`src/catalogue/helpscout.ts`](../../src/catalogue/helpscout.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `helpscout`, imported from `0-integrations/catalogue/helpscout`
- Categories: support, mail
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.helpscout.com/mailbox-api/overview/authentication/
- Base URL: `https://api.helpscout.net`

## Sign-in

### OAuth 2

The person consents at `https://secure.helpscout.net/authentication/authorizeClientApplication`; the code is exchanged at `https://api.helpscout.net/v2/oauth2/token`.

Before consenting, the person reads: “An account on Help Scout's Free plan cannot connect: that plan does not include API access.”

- Scopes asked: —.
- Refresh: a grant with a refresh token is refreshed at `https://api.helpscout.net/v2/oauth2/token`.
- Revoke: none declared.

```ts
import { helpscout } from '0-integrations/catalogue/helpscout';

// In integrations({ ... }):
entries: [helpscout],
oauth: { helpscout: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/helpscout; the person starts with a form posted to https://app.example.com/api/integrations/connect/helpscout.
const api = await app.open(helpscout, connectionId, owner);
const answer = await api?.conversations.list();
```

## Operations

A key ending in `?` may be missing or null.

### `conversations.list`

`GET /v2/conversations` · [docs](https://developer.helpscout.com/mailbox-api/endpoints/conversations/list/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `mailbox` | query | a string | no | An inbox id, or several separated by commas. |
| `status` | query | a string, one of `active`, `all`, `closed`, `open`, `pending`, `spam` | no | active by default. |
| `query` | query | a string | no |  |

Returns an object with `_embedded` (an object with `conversations` (a list, each an object with `id` (an integer), `number?` (an integer), `type?` (a string), `status?` (a string), `state?` (a string), `subject?` (a string), `mailboxId?` (an integer), `createdAt?` (a string))).

Paged (`nextUrl`): a walk reads the records at `_embedded.conversations`.

### `conversations.get`

`GET /v2/conversations/{conversationId}` · [docs](https://developer.helpscout.com/mailbox-api/endpoints/conversations/get/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversationId` | path | an integer | yes |  |

Returns an object with `id` (an integer), `number?` (an integer), `type?` (a string), `status?` (a string), `state?` (a string), `subject?` (a string), `mailboxId?` (an integer), `createdAt?` (a string), or null when it is not found.

### `inboxes.list`

`GET /v2/mailboxes` · [docs](https://developer.helpscout.com/mailbox-api/endpoints/inboxes/list/)

Returns an object with `_embedded` (an object with `mailboxes` (a list, each an object with `id` (an integer), `name?` (a string), `slug?` (a string), `email?` (a string), `createdAt?` (a string), `updatedAt?` (a string))).

Paged (`nextUrl`): a walk reads the records at `_embedded.mailboxes`.

### `conversations.create`

`POST /v2/conversations` · [docs](https://developer.helpscout.com/mailbox-api/endpoints/conversations/create/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `subject` | body | a string | yes |  |
| `type` | body | a string, one of `chat`, `email`, `phone` | yes |  |
| `mailboxId` | body | an integer | yes |  |
| `status` | body | a string, one of `active`, `closed`, `pending` | yes |  |
| `customer` | body | an object with `id?` (an integer), `email?` (a string), `firstName?` (a string), `lastName?` (a string) | yes |  |
| `threads` | body | a list, each an object with `type` (a string), `text?` (a string), `customer?` (an object with `id?` (an integer), `email?` (a string), `firstName?` (a string), `lastName?` (a string)), `draft?` (a boolean) | yes | At least one; each type is note, chat, phone, reply or customer. |
| `imported` | body | a boolean | no | true sends no emails or notifications. |
| `autoReply` | body | a boolean | no |  |
| `assignTo` | body | an integer | no |  |
| `tags` | body | a list, each a string | no |  |

Give every argument of at least one set: `customer.id`; or `customer.email`.

Returns an object with `threadIds?` (a list, each an integer).

### `drafts.create`

`POST /v2/conversations` · [docs](https://developer.helpscout.com/mailbox-api/endpoints/conversations/create/#creating-a-draft-conversation)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `subject` | body | a string | yes |  |
| `type` | body | `email` | yes |  |
| `mailboxId` | body | an integer | yes |  |
| `status` | body | a string, one of `active`, `closed`, `pending` | yes |  |
| `customer` | body | an object with `id?` (an integer), `email?` (a string), `firstName?` (a string), `lastName?` (a string) | yes |  |
| `threads` | body | a list, each an object with `type` (`reply`), `draft` (`true`), `text` (a string), `customer` (an object with `id?` (an integer), `email?` (a string), `firstName?` (a string), `lastName?` (a string)) | yes | Every thread is a reply and a draft: Help Scout sends a reply only when someone sends it; automatic workflows still run on new conversations. |
| `assignTo` | body | an integer | no |  |
| `tags` | body | a list, each a string | no |  |

Give every argument of at least one set: `customer.id`; or `customer.email`.

Returns an object with `threadIds?` (a list, each an integer).

### `conversations.update`

`PATCH /v2/conversations/{conversationId}` · [docs](https://developer.helpscout.com/mailbox-api/endpoints/conversations/update/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversationId` | path | an integer | yes |  |
| `op` | body | a string, one of `add`, `move`, `remove`, `replace` | yes | replace for every path but /mailboxId (move) and un-assigning /assignTo (remove). |
| `path` | body | a string, one of `/assignTo`, `/mailboxId`, `/primaryCustomer.id`, `/status`, `/subject` | yes | The field changed. |
| `value` | body | any JSON value | no | A string for /subject, one for /status (active, closed, open or pending: the entry does not check the value), a number for an id. |

Returns the answer as the provider sends it: the entry declares no shape.

### `threads.list`

`GET /v2/conversations/{conversationId}/threads` · [docs](https://developer.helpscout.com/mailbox-api/endpoints/conversations/threads/list/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversationId` | path | an integer | yes |  |

Returns an object with `_embedded` (an object with `threads` (a list, each an object with `id` (an integer), `type?` (a string), `status?` (a string), `state?` (a string), `body?` (any JSON value), `createdAt?` (a string), `createdBy?` (an object with `id?` (an integer), `type?` (a string), `email?` (a string)))).

Paged (`nextUrl`): a walk reads the records at `_embedded.threads`.

### `threads.create`

`POST /v2/conversations/{conversationId}/reply` · [docs](https://developer.helpscout.com/mailbox-api/endpoints/conversations/threads/reply/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversationId` | path | an integer | yes |  |
| `text` | body | a string | yes |  |
| `customer` | body | an object with `id?` (an integer) | yes | The customer replied to. |
| `draft` | body | a boolean | no | true creates a draft reply, which sends nothing. |
| `imported` | body | a boolean | no | true sends no emails or notifications. |
| `status` | body | a string, one of `active`, `closed`, `inbox_predefined`, `open`, `pending` | no | The conversation's new status; without it the reply thread reactivates the conversation. |
| `assignTo` | body | an integer | no |  |
| `cc` | body | a list, each a string | no |  |
| `bcc` | body | a list, each a string | no |  |

Returns the answer as the provider sends it: the entry declares no shape.

### `notes.create`

`POST /v2/conversations/{conversationId}/notes` · [docs](https://developer.helpscout.com/mailbox-api/endpoints/conversations/threads/note/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `conversationId` | path | an integer | yes |  |
| `text` | body | a string | yes |  |
| `imported` | body | a boolean | no | true sends no emails or notifications. |
| `status` | body | a string, one of `active`, `closed`, `inbox_predefined`, `open`, `pending` | no | The conversation's new status. |

Returns the answer as the provider sends it: the entry declares no shape.

### `customers.list`

`GET /v3/customers` · [docs](https://developer.helpscout.com/mailbox-api/endpoints/customers/list-v3/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `firstName` | query | a string | no |  |
| `lastName` | query | a string | no |  |
| `email` | query | a string | no |  |
| `createdSince` | query | a string | no | A date: customers created after it. |
| `modifiedSince` | query | a string | no | A date: customers modified after it. |

Returns an object with `_embedded` (an object with `customers` (a list, each an object with `id` (an integer), `firstName?` (a string), `lastName?` (a string), `organizationId?` (an integer), `createdAt?` (a string), `updatedAt?` (a string))).

Paged (`nextUrl`): a walk reads the records at `_embedded.customers`.

## Webhook

HMAC-SHA1 of the raw body, base64, in the `x-helpscout-signature` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/helpscout` once `webhooks: { secrets: { helpscout: secret } }` holds the secret.
