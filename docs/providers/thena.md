# Thena

Generated from [`src/catalogue/thena.ts`](../../src/catalogue/thena.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.thena.ai/api-reference/introduction>
- Id: `thena`, imported from `0-integrations/catalogue/thena`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://platform.thena.ai`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call in the `x-api-key` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | Your personal API key, in Settings \> Security \& access: it is tied to your user-level permissions. Tickets and comments need the Standard or Enterprise plan. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.tickets.list(…)`

`GET /v1/tickets` · [docs](<https://docs.thena.ai/api-reference/platform/tickets/get-all-tickets>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `teamId` | query | a string | no |  |
| `dateRange` | query | a string, one of `1d`, `2d`, `1w`, `2w`, `3w`, `4w`, `1m`, `3m` | no | A calendar range in UTC: 1d is since 00:00 UTC yesterday. |
| `limit` | query | a number | no | 10 by default, 1 to 100. |

Yields each record: an object with `id` (a string), `ticketId?` (a number), `title?` (a string), `status?` (a string), `teamId?` (a string), `requestorEmail?` (a string), `createdAt?` (a string), `updatedAt?` (a string).

Paged (`page`), read with `for await`.

### `api.tickets.get(…)`

`GET /v1/tickets/{id}` · [docs](<https://docs.thena.ai/api-reference/platform/tickets/get-a-ticket>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `ticketId?` (a number), `title?` (a string), `status?` (a string), `teamId?` (a string), `requestorEmail?` (a string), `createdAt?` (a string), `updatedAt?` (a string)).

### `api.tickets.create(…)`

`POST /v1/tickets` · [docs](<https://docs.thena.ai/api-reference/platform/tickets/create-a-ticket>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `title` | body | a string | yes |  |
| `requestorEmail` | body | a string | yes |  |
| `teamId` | body | a string | yes |  |
| `description` | body | a string | no |  |
| `statusName` | body | a string | no |  |
| `priorityName` | body | a string | no |  |
| `assignedAgentId` | body | a string | no |  |
| `assignedAgentEmail` | body | a string | no |  |
| `accountId` | body | a string | no |  |

Returns an object with `data` (an object with `id` (a string), `ticketId?` (a number), `title?` (a string), `status?` (a string), `teamId?` (a string), `requestorEmail?` (a string), `createdAt?` (a string), `updatedAt?` (a string)).

### `api.tickets.update(…)`

`PATCH /v1/tickets/{id}` · [docs](<https://docs.thena.ai/api-reference/platform/tickets/update-a-ticket>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `title` | body | a string | no |  |
| `description` | body | a string | no |  |
| `statusName` | body | a string | no |  |
| `priorityName` | body | a string | no |  |
| `assignedAgentId` | body | a string | no |  |
| `assignedAgentEmail` | body | a string | no |  |
| `accountId` | body | a string | no |  |

Returns an object with `data` (an object with `id` (a string), `ticketId?` (a number), `title?` (a string), `status?` (a string), `teamId?` (a string), `requestorEmail?` (a string), `createdAt?` (a string), `updatedAt?` (a string)).

### `api.comments.list(…)`

`GET /v1/tickets/{id}/comments` · [docs](<https://docs.thena.ai/api-reference/platform/tickets/get-comments-for-a-ticket>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `commentType` | query | a string, one of `comment`, `note` | yes |  |
| `visibility` | query | a string, one of `private`, `public` | yes |  |
| `page` | query | a number | no |  |
| `limit` | query | a number | no |  |

Returns an object with `data` (a list, each an object with `id` (a string), `contentHtml?` (any JSON value), `commentType?` (a string), `commentVisibility?` (a string), `authorId?` (a string), `createdAt?` (a string), `updatedAt?` (a string)).

### `api.comments.create(…)`

`POST /v1/tickets/{id}/comment` · [docs](<https://docs.thena.ai/api-reference/platform/tickets/comment-on-a-ticket>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `content` | body | a string | no |  |
| `contentHtml` | body | a string | no |  |
| `commentType` | body | a string | no | `comment`, or `note`: a note is internal, invisible to customers. |
| `commentVisibility` | body | a string | no | `public` or `private`. |
| `shouldSendEmail` | body | a boolean | no | Whether to send an email. |

Returns an object with `data` (an object with `id` (a string), `contentHtml?` (any JSON value), `commentType?` (a string), `commentVisibility?` (a string), `authorId?` (a string), `createdAt?` (a string), `updatedAt?` (a string)).

### `api.contacts.search(…)`

`GET /v1/search/contact-search` · [docs](<https://docs.thena.ai/api-reference/specs/platform-openapi.yaml>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | a string | yes | Matched against first name, last name, email and phone number. |
| `cursor` | query | a string | no | The ID of the last item of the previous page. |
| `limit` | query | a number | no | 1 to 100. |

Returns the answer as the provider sends it, or `null` when it is empty.
