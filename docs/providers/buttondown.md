# Buttondown

Generated from [`src/catalogue/buttondown.ts`](../../src/catalogue/buttondown.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.buttondown.com/api-authentication>
- Import: `import { buttondown } from '0-integrations/catalogue/buttondown'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.buttondown.com/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `authorization` header as `Token {apiKey}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | Manage your keys under API, Keys. A key other than the primary one needs subscriber\_access and email\_access set to write; no call here needs sending\_access. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.tags.list(…)`

`GET /tags` · [docs](<https://docs.buttondown.com/api-tags-list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_size` | query | `integer` | no | Results a page, 100 by default. |

Yields `{ id: string; name: string; color: string; creation_date: string; description?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.subscribers.list(…)`

`GET /subscribers` · [docs](<https://docs.buttondown.com/api-subscribers-list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email_address` | query | `string` | no | Subscribers whose email address contains the given string. |
| `tag` | query | `string` | no | Subscribers with this tag. |
| `type` | query | `string` | no | Subscribers of this type (regular, unsubscribed, unactivated, …). |

Yields `{ id: string; email_address: string; type: string; tags: string[]; creation_date: string; notes?: string; metadata?: unknown; unsubscription_date?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.subscribers.get(…)`

`GET /subscribers/{id_or_email}` · [docs](<https://docs.buttondown.com/api-subscribers-retrieve>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id_or_email` | path | `string` | yes | The ID or email address of the subscriber. |

Returns `{ id: string; email_address: string; type: string; tags: string[]; creation_date: string; notes?: string; metadata?: unknown; unsubscription_date?: string }` (or `null` on 404).

### `api.subscribers.create(…)`

`POST /subscribers` · [docs](<https://docs.buttondown.com/api-subscribers-create>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email_address` | body | `string` | yes |  |
| `tags` | body | `string[]` | no | Tag names; a tag that does not exist is created, which needs a plan with tags. |
| `notes` | body | `string` | no |  |
| `metadata` | body | `unknown` | no |  |
| `type` | body | `"regular"` | no | Skips the confirmation email: "disable it on a per-subscriber basis by providing a type of regular". |

Returns `{ id: string; email_address: string; type: string; tags: string[]; creation_date: string; notes?: string; metadata?: unknown; unsubscription_date?: string }`.

Takes an [`idempotencyKey`](../modules/client.md#a-write-that-is-made-once) of up to 200 characters, sent as `x-idempotency-key`.

### `api.subscribers.update(…)`

`PATCH /subscribers/{id_or_email}` · [docs](<https://docs.buttondown.com/api-subscribers-update>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id_or_email` | path | `string` | yes | The ID or email address of the subscriber. |
| `email_address` | body | `string` | no |  |
| `tags` | body | `string[]` | no |  |
| `notes` | body | `string` | no |  |
| `metadata` | body | `unknown` | no |  |
| `type` | body | `string` (`regular`, `unsubscribed`) | no | regular reactivates an unsubscribed subscriber with no confirmation email; unsubscribed applies only to an active subscriber and cancels a premium one's Stripe subscription. |

Returns `{ id: string; email_address: string; type: string; tags: string[]; creation_date: string; notes?: string; metadata?: unknown; unsubscription_date?: string }`.

Takes an [`idempotencyKey`](../modules/client.md#a-write-that-is-made-once) of up to 200 characters, sent as `x-idempotency-key`.

### `api.emails.list(…)`

`GET /emails` · [docs](<https://docs.buttondown.com/api-emails-list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | `string` | no | Emails with this status (draft, scheduled, sent, …). |

Yields `{ id: string; subject: string; status: string; creation_date: string; modification_date: string; absolute_url: string; publish_date?: string; slug?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.emails.get(…)`

`GET /emails/{id}` · [docs](<https://docs.buttondown.com/api-emails-retrieve>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; subject: string; status: string; creation_date: string; modification_date: string; absolute_url: string; publish_date?: string; slug?: string }` (or `null` on 404).

### `api.emails.create(…)`

`POST /emails` · [docs](<https://docs.buttondown.com/api-emails-create>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `subject` | body | `string` | yes |  |
| `status` | body | `"draft"` | yes |  |
| `body` | body | `string` | no | Markdown or HTML. |

Returns `{ id: string; subject: string; status: string; creation_date: string; modification_date: string; absolute_url: string; publish_date?: string; slug?: string }`.

Takes an [`idempotencyKey`](../modules/client.md#a-write-that-is-made-once) of up to 200 characters, sent as `x-idempotency-key`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-buttondown-signature` after `sha256=`.
Deduped on body `id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/buttondown`.
