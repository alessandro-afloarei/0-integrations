# Reply.io

Generated from [`src/catalogue/replyio.ts`](../../src/catalogue/replyio.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.reply.io/api-reference/authentication>
- Id: `replyio`, imported from `0-integrations/catalogue/replyio`
- Categories: sales
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.reply.io`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | A user API key, under Settings, then API Key, which acts as you: a Team key also works but acts as the workspace owner, and an Organization key needs the acting user ID below. Give it the contacts:write and sequences:operate scopes (each also covers reading). |
| `userId` | Acting user ID | the person, optional |  |  | Only for an Organization API key, which must name on every request the Reply user it acts as: that user's ID. Leave it blank for a user API key. Given with a Team key, the key acts as that user. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.sequences.list(…)`

`GET /v3/sequences` · [docs](<https://docs.reply.io/api-reference/sequences/list-all-sequences>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `top` | query | an integer | no | At most 1000, 25 by default. |

Yields each record: an object with `id` (an integer), `name?` (a string), `status?` (a string), `isArchived?` (a boolean), `ownerUserId?` (an integer), `created?` (a string).

Paged (`offset`), read with `for await`.

### `api.contacts.list(…)`

`GET /v3/contacts` · [docs](<https://docs.reply.io/api-reference/contacts/list-all-contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `top` | query | an integer | no | At most 1000, 25 by default. |

Yields each record: an object with `id` (an integer), `email?` (a string), `firstName?` (a string), `lastName?` (a string), `company?` (a string), `ownerUserId?` (an integer), `createdAt?` (a string), `lastModifiedAt?` (a string).

Paged (`offset`), read with `for await`.

### `api.contacts.get(…)`

`GET /v3/contacts/{id}` · [docs](<https://docs.reply.io/api-reference/contacts/get-a-contact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `email?` (a string), `firstName?` (a string), `lastName?` (a string), `company?` (a string), `ownerUserId?` (an integer), `createdAt?` (a string), `lastModifiedAt?` (a string), or `null` when it is not found.

### `api.contacts.create(…)`

`POST /v3/contacts` · [docs](<https://docs.reply.io/api-reference/contacts/create-a-contact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `firstName` | body | a string | no |  |
| `lastName` | body | a string | no |  |
| `title` | body | a string | no |  |
| `company` | body | a string | no |  |
| `phone` | body | a string | no |  |
| `linkedInUrl` | body | a string | no | The LinkedIn profile URL. |
| `email` | body | a string | no | The email. |

Give every argument of at least one set: `email`; or `linkedInUrl`.

Returns an object with `id` (an integer), `email?` (a string), `firstName?` (a string), `lastName?` (a string), `company?` (a string), `ownerUserId?` (an integer), `createdAt?` (a string), `lastModifiedAt?` (a string).

### `api.contacts.update(…)`

`PATCH /v3/contacts/{id}` · [docs](<https://docs.reply.io/api-reference/contacts/update-a-contact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |
| `email` | body | a string | no |  |
| `firstName` | body | a string | no |  |
| `lastName` | body | a string | no |  |
| `title` | body | a string | no |  |
| `company` | body | a string | no |  |
| `phone` | body | a string | no |  |
| `linkedInUrl` | body | a string | no |  |

Returns an object with `id` (an integer), `email?` (a string), `firstName?` (a string), `lastName?` (a string), `company?` (a string), `ownerUserId?` (an integer), `createdAt?` (a string), `lastModifiedAt?` (a string).

### `api.contactLinks.create(…)`

`POST /v3/sequences/{id}/contact-links/bulk` · [docs](<https://docs.reply.io/api-reference/sequence-contacts/bulk-add-contacts-to-sequence>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |
| `contactIds` | body | a list, each an integer | yes | Up to 10,000 contact ids. |

Returns an object with `added?` (a list, each an integer), `notProcessed?` (any JSON value).
