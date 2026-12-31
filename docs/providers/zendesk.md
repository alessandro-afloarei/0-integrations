# Zendesk

Generated from [`src/catalogue/zendesk.ts`](../../src/catalogue/zendesk.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.zendesk.com/api-reference/introduction/security-and-auth/>
- Import: `import { zendesk } from '0-integrations/catalogue/zendesk'`
- Categories: support
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{subdomain}.zendesk.com/api/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.zendesk` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://{subdomain}.zendesk.com/oauth/authorizations/new`; the code is exchanged at `https://{subdomain}.zendesk.com/oauth/tokens`; the access token is sent as a Bearer token in `authorization`.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `subdomain` | Zendesk subdomain | the user | The part before .zendesk.com in your Zendesk address: your core subdomain, not a host-mapped one. |

- Redirect URI: `<baseUrl>/callback/zendesk`.
- Scopes: `tickets:read`, `tickets:write`, `users:read` (all required).
- Refresh: `https://{subdomain}.zendesk.com/oauth/tokens`.
- Revoke: `DELETE /oauth/tokens/current.json` with the access token.

### Key

Use `signInWith(zendesk, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call by HTTP Basic, user `{email}/token` and password `{token}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `subdomain` | Zendesk subdomain | the user | The part before .zendesk.com in your Zendesk address: your core subdomain, not a host-mapped one. |
| `email` | Email address | the user | The email address of the agent or admin you sign in as: the token acts with that user's role. |
| `apiToken` | API token | the user, secret | For your own Zendesk instance: an app for other Zendesk customers connects with the OAuth 2 sign-in, as Zendesk requires. An admin makes it in Admin Center under Apps and integrations, APIs, Zendesk API. Zendesk has deprecated API tokens. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.tickets.list(…)`

`GET /tickets` · [docs](<https://developer.zendesk.com/api-reference/ticketing/tickets/tickets/#list-tickets>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[size]` | query | `integer` | yes | Records per page, at most 100. Sending it pages by cursor. |
| `external_id` | query | `string` | no |  |
| `sort` | query | `string` | no | updated\_at, id or status; a leading - sorts descending. |

Yields `{ id: integer; subject?: string; status?: string; priority?: string; requester_id?: integer; assignee_id?: integer; created_at?: string; updated_at?: string }`.

Paged (`cursor`), read with `for await`.

### `api.tickets.get(…)`

`GET /tickets/{ticket_id}` · [docs](<https://developer.zendesk.com/api-reference/ticketing/tickets/tickets/#show-ticket>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `ticket_id` | path | `integer` | yes |

Returns `{ ticket: { id: integer; subject?: string; status?: string; priority?: string; requester_id?: integer; assignee_id?: integer; created_at?: string; updated_at?: string } }`.

### `api.tickets.create(…)`

`POST /tickets` · [docs](<https://developer.zendesk.com/api-reference/ticketing/tickets/tickets/#create-ticket>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket` | body | `{ comment: { body?: string; html_body?: string; public?: boolean }; subject?: string; status?: string; priority?: string; type?: string; requester_id?: integer; requester?: unknown; assignee_id?: integer; group_id?: integer; tags?: string[]; external_id?: string }` | yes | The comment is the reply: `comment.public: false` keeps it an internal note, and the first comment's `public` holds for later ones unless changed. `status` is new, open, pending, hold, solved or closed; `priority` urgent, high, normal or low; `tags` replaces the ticket's tags. |

Returns `{ ticket: { id: integer; subject?: string; status?: string; priority?: string; requester_id?: integer; assignee_id?: integer; created_at?: string; updated_at?: string } }`.

Takes an [`idempotencyKey`](../modules/client.md#a-write-that-is-made-once), sent as `idempotency-key`.

### `api.tickets.update(…)`

`PUT /tickets/{ticket_id}` · [docs](<https://developer.zendesk.com/api-reference/ticketing/tickets/tickets/#update-ticket>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket_id` | path | `integer` | yes |  |
| `ticket` | body | `{ comment?: { body?: string; html_body?: string; public?: boolean }; subject?: string; status?: string; priority?: string; type?: string; requester_id?: integer; requester?: unknown; assignee_id?: integer; group_id?: integer; tags?: string[]; external_id?: string }` | yes | The comment is the reply: `comment.public: false` keeps it an internal note, and the first comment's `public` holds for later ones unless changed. `status` is new, open, pending, hold, solved or closed; `priority` urgent, high, normal or low; `tags` replaces the ticket's tags. |

Returns `{ ticket: { id: integer; subject?: string; status?: string; priority?: string; requester_id?: integer; assignee_id?: integer; created_at?: string; updated_at?: string } }`.

### `api.comments.list(…)`

`GET /tickets/{ticket_id}/comments` · [docs](<https://developer.zendesk.com/api-reference/ticketing/tickets/ticket_comments/#list-comments>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket_id` | path | `integer` | yes |  |
| `page[size]` | query | `integer` | yes | Records per page, at most 100. Sending it pages by cursor. |

Yields `{ id: integer; type?: string; author_id?: integer; body?: unknown; public?: boolean; created_at?: string }`.

Paged (`cursor`), read with `for await`.

### `api.users.list(…)`

`GET /users` · [docs](<https://developer.zendesk.com/api-reference/ticketing/users/users/#list-users>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[size]` | query | `integer` | yes | Records per page, at most 100. Sending it pages by cursor. |
| `role` | query | `string` | no | end-user, agent, admin or a custom role name. |

Yields `{ id: integer; name?: string; email?: string; role?: string; organization_id?: integer; active?: boolean; created_at?: string; updated_at?: string }`.

Paged (`cursor`), read with `for await`.

### `api.users.search(…)`

`GET /users/search` · [docs](<https://developer.zendesk.com/api-reference/ticketing/users/users/#search-users>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | `string` | no | Zendesk search syntax: part or all of a name, email address, notes or phone. |
| `external_id` | query | `string` | no |  |

Yields `{ id: integer; name?: string; email?: string; role?: string; organization_id?: integer; active?: boolean; created_at?: string; updated_at?: string }`.

Paged (`nextUrl`), read with `for await`.

## Webhook

HMAC-SHA256 of `{timestamp}{body}` (base64) in `x-zendesk-webhook-signature`.
Timestamp in `x-zendesk-webhook-signature-timestamp` (checked for age).

Webhook endpoint: `<baseUrl>/webhooks/zendesk`.
