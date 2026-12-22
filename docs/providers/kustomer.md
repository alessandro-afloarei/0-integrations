# Kustomer

Generated from [`src/catalogue/kustomer.ts`](../../src/catalogue/kustomer.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.kustomer.com/docs/get-started/api-keys-and-roles>
- Import: `import { kustomer } from '0-integrations/catalogue/kustomer'`
- Categories: support
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{org}.api.kustomerapp.com/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `org` | Kustomer org | the user | The subdomain you sign in at: acme in acme.kustomerapp.com. |
| `apiKey` | API key | the user, secret | An admin makes it under Settings \> Security \> API Keys. Give it only the roles these calls need: org.permission.conversation.read, .create and .update, org.permission.message.read, org.permission.note.create and org.permission.customer.read. Its roles cannot be changed later. To act as the person who signs in instead, connect Kustomer (user). |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.conversations.list(…)`

`GET /conversations` · [docs](<https://developer.kustomer.com/api/core-resources/get-conversations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | `integer` | no | At most 100 on most lists. |

Yields `{ id: string; attributes: { name: string; status: string; priority?: integer; createdAt: string; updatedAt: string } }`.

Paged (`nextUrl`), read with `for await`.

### `api.conversations.get(…)`

`GET /conversations/{id}` · [docs](<https://developer.kustomer.com/api/core-resources/get-conversation-by-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ data: { id: string; attributes: { name: string; status: string; priority?: integer; createdAt: string; updatedAt: string } } }` (or `null` on 404).

### `api.conversations.create(…)`

`POST /conversations` · [docs](<https://developer.kustomer.com/api/core-resources/create-conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer` | body | `string` | yes | The customer's id. |
| `name` | body | `string` | no |  |
| `priority` | body | `integer` | no | 1 (lowest) to 5 (highest). |
| `assignedUsers` | body | `string[]` | no | Up to 10 user ids; replaces the list. |
| `assignedTeams` | body | `string[]` | no | Up to 10 team ids; replaces the list. |
| `status` | body | `string` (`open`, `done`) | no |  |

Returns `{ data: { id: string; attributes: { name: string; status: string; priority?: integer; createdAt: string; updatedAt: string } } }`.

### `api.conversations.update(…)`

`PUT /conversations/{id}` · [docs](<https://developer.kustomer.com/api/core-resources/update-conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes |  |
| `name` | body | `string` | no |  |
| `priority` | body | `integer` | no | 1 (lowest) to 5 (highest). |
| `assignedUsers` | body | `string[]` | no | Up to 10 user ids; replaces the list. |
| `assignedTeams` | body | `string[]` | no | Up to 10 team ids; replaces the list. |
| `status` | body | `string` (`open`, `done`) | no | Snoozing needs a snooze object the entry does not send. |

Returns `{ data: { id: string; attributes: { name: string; status: string; priority?: integer; createdAt: string; updatedAt: string } } }`.

### `api.messages.list(…)`

`GET /conversations/{id}/messages` · [docs](<https://developer.kustomer.com/api/core-resources/get-messages-by-conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes |  |
| `pageSize` | query | `integer` | no | At most 100 on most lists. |

Yields `{ id: string; attributes: { channel: string; direction: string; preview: string; status?: string; sentAt: string; createdAt: string } }`.

Paged (`nextUrl`), read with `for await`.

### `api.notes.create(…)`

`POST /conversations/{id}/notes` · [docs](<https://developer.kustomer.com/api/core-resources/create-note-within-conversation>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes |  |
| `body` | body | `string` | yes | Up to 10,240 characters. |

Returns `{ data: { id: string; attributes: { body: string; createdAt: string } } }`.

### `api.customers.list(…)`

`GET /customers` · [docs](<https://developer.kustomer.com/api/core-resources/get-customers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | `integer` | no | At most 1,000, 100 by default; 100, 250 or 500 reach all of the first 10,000. |

Yields `{ id: string; attributes: { name: string; emails?: { email?: string }[]; phones?: { phone?: string }[]; createdAt: string; updatedAt: string } }`.

Paged (`nextUrl`), read with `for await`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-kustomer-webhook-signature`.
Deduped on body `id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/kustomer`.
