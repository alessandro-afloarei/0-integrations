# Thena

Generated from [`src/catalogue/thena.ts`](../../src/catalogue/thena.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.thena.ai/api-reference/introduction>
- Import: `import { thena } from '0-integrations/catalogue/thena'`
- Categories: support
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://platform.thena.ai`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `x-api-key` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | Your personal API key, in Settings \> Security \& access: it is tied to your user-level permissions. Tickets and comments need the Standard or Enterprise plan. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.tickets.list(…)`

`GET /v1/tickets` · [docs](<https://docs.thena.ai/api-reference/platform/tickets/get-all-tickets>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `teamId` | query | `string` | no |  |
| `dateRange` | query | `string` (`1d`, `2d`, `1w`, `2w`, `3w`, `4w`, `1m`, `3m`) | no | A calendar range in UTC: 1d is since 00:00 UTC yesterday. |
| `limit` | query | `number` | no | 10 by default, 1 to 100. |

Yields `{ id: string; ticketId?: number; title?: string; status?: string; teamId?: string; requestorEmail?: string; createdAt?: string; updatedAt?: string }`.

Paged (`page`), read with `for await`.

### `api.tickets.get(…)`

`GET /v1/tickets/{id}` · [docs](<https://docs.thena.ai/api-reference/platform/tickets/get-a-ticket>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ data: { id: string; ticketId?: number; title?: string; status?: string; teamId?: string; requestorEmail?: string; createdAt?: string; updatedAt?: string } }`.

### `api.tickets.create(…)`

`POST /v1/tickets` · [docs](<https://docs.thena.ai/api-reference/platform/tickets/create-a-ticket>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `title` | body | `string` | yes |
| `requestorEmail` | body | `string` | yes |
| `teamId` | body | `string` | yes |
| `description` | body | `string` | no |
| `statusName` | body | `string` | no |
| `priorityName` | body | `string` | no |
| `assignedAgentId` | body | `string` | no |
| `assignedAgentEmail` | body | `string` | no |
| `accountId` | body | `string` | no |

Returns `{ data: { id: string; ticketId?: number; title?: string; status?: string; teamId?: string; requestorEmail?: string; createdAt?: string; updatedAt?: string } }`.

### `api.tickets.update(…)`

`PATCH /v1/tickets/{id}` · [docs](<https://docs.thena.ai/api-reference/platform/tickets/update-a-ticket>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |
| `title` | body | `string` | no |
| `description` | body | `string` | no |
| `statusName` | body | `string` | no |
| `priorityName` | body | `string` | no |
| `assignedAgentId` | body | `string` | no |
| `assignedAgentEmail` | body | `string` | no |
| `accountId` | body | `string` | no |

Returns `{ data: { id: string; ticketId?: number; title?: string; status?: string; teamId?: string; requestorEmail?: string; createdAt?: string; updatedAt?: string } }`.

### `api.comments.list(…)`

`GET /v1/tickets/{id}/comments` · [docs](<https://docs.thena.ai/api-reference/platform/tickets/get-comments-for-a-ticket>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |
| `commentType` | query | `string` (`comment`, `note`) | yes |
| `visibility` | query | `string` (`private`, `public`) | yes |
| `page` | query | `number` | no |
| `limit` | query | `number` | no |

Returns `{ data: { id: string; contentHtml?: unknown; commentType?: string; commentVisibility?: string; authorId?: string; createdAt?: string; updatedAt?: string }[] }`.

### `api.comments.create(…)`

`POST /v1/tickets/{id}/comment` · [docs](<https://docs.thena.ai/api-reference/platform/tickets/comment-on-a-ticket>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes |  |
| `content` | body | `string` | no |  |
| `contentHtml` | body | `string` | no |  |
| `commentType` | body | `string` | no | `comment`, or `note`: a note is internal, invisible to customers. |
| `commentVisibility` | body | `string` | no | `public` or `private`. |
| `shouldSendEmail` | body | `boolean` | no | Whether to send an email. |

Returns `{ data: { id: string; contentHtml?: unknown; commentType?: string; commentVisibility?: string; authorId?: string; createdAt?: string; updatedAt?: string } }`.

### `api.contacts.search(…)`

`GET /v1/search/contact-search` · [docs](<https://docs.thena.ai/api-reference/specs/platform-openapi.yaml>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | `string` | yes | Matched against first name, last name, email and phone number. |
| `cursor` | query | `string` | no | The ID of the last item of the previous page. |
| `limit` | query | `number` | no | 1 to 100. |

Returns provider response as-is (or `null` when empty).
