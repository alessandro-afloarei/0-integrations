# Zammad

Generated from [`src/catalogue/zammad.ts`](../../src/catalogue/zammad.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.zammad.org/en/latest/api/intro.html>
- Import: `import { zammad } from '0-integrations/catalogue/zammad'`
- Categories: support
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}/api/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `authorization` header as `Token token={token}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `host` | Zammad host | the user | The host name of your Zammad, without https://, with its port if it is not 443 (zammad.example.com:8443). A Zammad on plain HTTP (the zammad.conf a package installs, for local testing only), or with a certificate that is not publicly trusted, cannot connect. |
| `accessToken` | Personal access token | the user, secret | Create it in your profile (Avatar, Profile, Token Access) with the ticket.agent permission. An admin can switch token access off. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.tickets.list(…)`

`GET /tickets` · [docs](<https://docs.zammad.org/en/latest/api/ticket/index.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | yes | Objects per page; paging needs it, and Zammad caps it at a limit of its own. |

Yields `{ id: integer; number?: string; title?: string; state_id?: integer; group_id?: integer; customer_id?: integer; created_at?: string; updated_at?: string }`.

Paged (`page`), read with `for await`.

### `api.tickets.search(…)`

`GET /tickets/search` · [docs](<https://docs.zammad.org/en/latest/api/intro.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | `string` | yes |  |
| `sort_by` | query | `string` | no |  |
| `order_by` | query | `string` (`asc`, `desc`) | no |  |
| `per_page` | query | `integer` | yes | Objects per page; paging needs it, and Zammad caps it at a limit of its own. |

Yields `{ id: integer; number?: string; title?: string; state_id?: integer; group_id?: integer; customer_id?: integer; created_at?: string; updated_at?: string }`.

Paged (`page`), read with `for await`.

### `api.tickets.get(…)`

`GET /tickets/{id}` · [docs](<https://docs.zammad.org/en/latest/api/ticket/index.html>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `integer` | yes |

Returns `{ id: integer; number?: string; title?: string; state_id?: integer; group_id?: integer; customer_id?: integer; created_at?: string; updated_at?: string }`.

### `api.tickets.create(…)`

`POST /tickets` · [docs](<https://docs.zammad.org/en/latest/api/ticket/index.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `title` | body | `string` | no |  |
| `group` | body | `string` | no | A group's name. |
| `state` | body | `string` | no | A state's name, such as new, open or closed (the entry does not check the value). |
| `priority` | body | `string` | no | A priority's name, such as 3 high. |
| `article` | body | `{ subject?: string; body?: string; type?: string; sender?: string; internal?: boolean }` | no | A new article on the ticket. type: email, phone, note and more; sender: Agent, Customer or System (the page asks for Customer when the ticket is made on a customer's behalf); internal: true keeps the article to agents; an outgoing email article is still sent. |
| `x-zammad-suppress-notifications` | header | `boolean` | no | true: no agent notifications (email and in-app); ignored for customers. |
| `customer` | body | `string` | no | The customer's email address. |

Returns `{ id: integer; number?: string; title?: string; state_id?: integer; group_id?: integer; customer_id?: integer; created_at?: string; updated_at?: string }`.

### `api.tickets.update(…)`

`PUT /tickets/{id}` · [docs](<https://docs.zammad.org/en/latest/api/ticket/index.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `integer` | yes |  |
| `title` | body | `string` | no |  |
| `group` | body | `string` | no | A group's name. |
| `state` | body | `string` | no | A state's name, such as new, open or closed (the entry does not check the value). |
| `priority` | body | `string` | no | A priority's name, such as 3 high. |
| `article` | body | `{ subject?: string; body?: string; type?: string; internal?: boolean }` | no | A new article on the ticket. type: email, phone, note and more; internal: true keeps the article to agents; an outgoing email article is still sent. |
| `x-zammad-suppress-notifications` | header | `boolean` | no | true: no agent notifications (email and in-app); ignored for customers. |

Returns `{ id: integer; number?: string; title?: string; state_id?: integer; group_id?: integer; customer_id?: integer; created_at?: string; updated_at?: string }`.

### `api.articles.list(…)`

`GET /ticket_articles/by_ticket/{ticket_id}` · [docs](<https://docs.zammad.org/en/latest/api/ticket/articles.html>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `ticket_id` | path | `integer` | yes |

Returns `{ id: integer; ticket_id?: integer; type?: string; sender?: string; from?: string; internal?: boolean; body?: unknown; created_at?: string }[]`.

### `api.articles.create(…)`

`POST /ticket_articles` · [docs](<https://docs.zammad.org/en/latest/api/ticket/articles.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket_id` | body | `integer` | no |  |
| `to` | body | `string` | no |  |
| `subject` | body | `string` | no |  |
| `body` | body | `string` | no |  |
| `content_type` | body | `string` (`text/html`, `text/plain`) | no |  |
| `type` | body | `string` | no | email: sent to `to`, or recorded as incoming, depending on the sender; note: an internal note; phone, web and more. |
| `internal` | body | `boolean` | no | true keeps the article to agents; an outgoing email article is still sent. |

Returns `{ id: integer; ticket_id?: integer; type?: string; sender?: string; from?: string; internal?: boolean; body?: unknown; created_at?: string }`.

### `api.users.list(…)`

`GET /users` · [docs](<https://docs.zammad.org/en/latest/api/user.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | yes | Objects per page; paging needs it, and Zammad caps it at a limit of its own. |

Yields `{ id: integer; login?: string; firstname?: string; lastname?: string; email?: string; organization_id?: integer; created_at?: string; updated_at?: string }`.

Paged (`page`), read with `for await`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-hub-signature-256` after `sha256=`.

Webhook endpoint: `<baseUrl>/webhooks/zammad`.
