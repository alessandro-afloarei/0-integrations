# Kustomer

Generated from [`src/catalogue/kustomer.ts`](../../src/catalogue/kustomer.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `kustomer`, imported from `0-integrations/catalogue/kustomer`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.kustomer.com/docs/get-started/api-keys-and-roles
- Base URL: `https://{org}.api.kustomerapp.com/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `org` | Kustomer org | the person |  |  | The subdomain you sign in at: acme in acme.kustomerapp.com. |
| `apiKey` | API key | the person, secret |  |  | An admin makes it under Settings > Security > API Keys. Give it only the roles these calls need: org.permission.conversation.read, .create and .update, org.permission.message.read, org.permission.note.create and org.permission.customer.read. Its roles cannot be changed later. To act as the person who signs in instead, connect Kustomer (user). |

```ts
import { kustomer } from '0-integrations/catalogue/kustomer';

// In integrations({ ... }):
entries: [kustomer],

// The person's form posts { secret: { apiKey }, values: { org } } to https://app.example.com/api/integrations/connect/kustomer.
const api = await app.open(kustomer, connectionId, owner);
const answer = await api?.conversations.list();
```

## Operations

A key ending in `?` may be missing or null.

### `conversations.list`

`GET /conversations` · [docs](https://developer.kustomer.com/api/core-resources/get-conversations)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | an integer | no | At most 100 on most lists. |

Returns an object with `data` (a list, each an object with `id` (a string), `attributes` (an object with `name` (a string), `status` (a string), `priority?` (an integer), `createdAt` (a string), `updatedAt` (a string))).

Paged (`nextUrl`): a walk reads the records at `data`.

### `conversations.get`

`GET /conversations/{id}` · [docs](https://developer.kustomer.com/api/core-resources/get-conversation-by-id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `attributes` (an object with `name` (a string), `status` (a string), `priority?` (an integer), `createdAt` (a string), `updatedAt` (a string))), or null when it is not found.

### `conversations.create`

`POST /conversations` · [docs](https://developer.kustomer.com/api/core-resources/create-conversation)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer` | body | a string | yes | The customer's id. |
| `name` | body | a string | no |  |
| `priority` | body | an integer | no | 1 (lowest) to 5 (highest). |
| `assignedUsers` | body | a list, each a string | no | Up to 10 user ids; replaces the list. |
| `assignedTeams` | body | a list, each a string | no | Up to 10 team ids; replaces the list. |
| `status` | body | a string, one of `open`, `done` | no |  |

Returns an object with `data` (an object with `id` (a string), `attributes` (an object with `name` (a string), `status` (a string), `priority?` (an integer), `createdAt` (a string), `updatedAt` (a string))).

### `conversations.update`

`PUT /conversations/{id}` · [docs](https://developer.kustomer.com/api/core-resources/update-conversation)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `name` | body | a string | no |  |
| `priority` | body | an integer | no | 1 (lowest) to 5 (highest). |
| `assignedUsers` | body | a list, each a string | no | Up to 10 user ids; replaces the list. |
| `assignedTeams` | body | a list, each a string | no | Up to 10 team ids; replaces the list. |
| `status` | body | a string, one of `open`, `done` | no | Snoozing needs a snooze object the entry does not send. |

Returns an object with `data` (an object with `id` (a string), `attributes` (an object with `name` (a string), `status` (a string), `priority?` (an integer), `createdAt` (a string), `updatedAt` (a string))).

### `messages.list`

`GET /conversations/{id}/messages` · [docs](https://developer.kustomer.com/api/core-resources/get-messages-by-conversation)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `pageSize` | query | an integer | no | At most 100 on most lists. |

Returns an object with `data` (a list, each an object with `id` (a string), `attributes` (an object with `channel` (a string), `direction` (a string), `preview` (a string), `status?` (a string), `sentAt` (a string), `createdAt` (a string))).

Paged (`nextUrl`): a walk reads the records at `data`.

### `notes.create`

`POST /conversations/{id}/notes` · [docs](https://developer.kustomer.com/api/core-resources/create-note-within-conversation)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `body` | body | a string | yes | Up to 10,240 characters. |

Returns an object with `data` (an object with `id` (a string), `attributes` (an object with `body` (a string), `createdAt` (a string))).

### `customers.list`

`GET /customers` · [docs](https://developer.kustomer.com/api/core-resources/get-customers)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | an integer | no | At most 1,000, 100 by default; 100, 250 or 500 reach all of the first 10,000. |

Returns an object with `data` (a list, each an object with `id` (a string), `attributes` (an object with `name` (a string), `emails?` (a list, each an object with `email?` (a string)), `phones?` (a list, each an object with `phone?` (a string)), `createdAt` (a string), `updatedAt` (a string))).

Paged (`nextUrl`): a walk reads the records at `data`.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-kustomer-webhook-signature` header.
Each delivery is deduped on `id`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/kustomer` once `webhooks: { secrets: { kustomer: secret } }` holds the secret.
