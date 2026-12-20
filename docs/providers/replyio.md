# Reply.io

Generated from [`src/catalogue/replyio.ts`](../../src/catalogue/replyio.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.reply.io/api-reference/authentication>
- Import: `import { replyio } from '0-integrations/catalogue/replyio'`
- Categories: sales
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.reply.io`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | A user API key, under Settings, then API Key, which acts as you: a Team key also works but acts as the workspace owner, and an Organization key needs the acting user ID below. Give it the contacts:write and sequences:operate scopes (each also covers reading). |
| `userId` | Acting user ID | the user, optional | Only for an Organization API key, which must name on every request the Reply user it acts as: that user's ID. Leave it blank for a user API key. Given with a Team key, the key acts as that user. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.sequences.list(…)`

`GET /v3/sequences` · [docs](<https://docs.reply.io/api-reference/sequences/list-all-sequences>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `top` | query | `integer` | no | At most 1000, 25 by default. |

Yields `{ id: integer; name?: string; status?: string; isArchived?: boolean; ownerUserId?: integer; created?: string }`.

Paged (`offset`), read with `for await`.

### `api.contacts.list(…)`

`GET /v3/contacts` · [docs](<https://docs.reply.io/api-reference/contacts/list-all-contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `top` | query | `integer` | no | At most 1000, 25 by default. |

Yields `{ id: integer; email?: string; firstName?: string; lastName?: string; company?: string; ownerUserId?: integer; createdAt?: string; lastModifiedAt?: string }`.

Paged (`offset`), read with `for await`.

### `api.contacts.get(…)`

`GET /v3/contacts/{id}` · [docs](<https://docs.reply.io/api-reference/contacts/get-a-contact>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `integer` | yes |

Returns `{ id: integer; email?: string; firstName?: string; lastName?: string; company?: string; ownerUserId?: integer; createdAt?: string; lastModifiedAt?: string }` (or `null` on 404).

### `api.contacts.create(…)`

`POST /v3/contacts` · [docs](<https://docs.reply.io/api-reference/contacts/create-a-contact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `firstName` | body | `string` | no |  |
| `lastName` | body | `string` | no |  |
| `title` | body | `string` | no |  |
| `company` | body | `string` | no |  |
| `phone` | body | `string` | no |  |
| `linkedInUrl` | body | `string` | no | The LinkedIn profile URL. |
| `email` | body | `string` | no | The email. |

Require at least one set: `email`; or `linkedInUrl`.

Returns `{ id: integer; email?: string; firstName?: string; lastName?: string; company?: string; ownerUserId?: integer; createdAt?: string; lastModifiedAt?: string }`.

### `api.contacts.update(…)`

`PATCH /v3/contacts/{id}` · [docs](<https://docs.reply.io/api-reference/contacts/update-a-contact>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `integer` | yes |
| `email` | body | `string` | no |
| `firstName` | body | `string` | no |
| `lastName` | body | `string` | no |
| `title` | body | `string` | no |
| `company` | body | `string` | no |
| `phone` | body | `string` | no |
| `linkedInUrl` | body | `string` | no |

Returns `{ id: integer; email?: string; firstName?: string; lastName?: string; company?: string; ownerUserId?: integer; createdAt?: string; lastModifiedAt?: string }`.

### `api.contactLinks.create(…)`

`POST /v3/sequences/{id}/contact-links/bulk` · [docs](<https://docs.reply.io/api-reference/sequence-contacts/bulk-add-contacts-to-sequence>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `integer` | yes |  |
| `contactIds` | body | `integer[]` | yes | Up to 10,000 contact ids. |

Returns `{ added?: integer[]; notProcessed?: unknown }`.
