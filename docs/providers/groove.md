# Groove

Generated from [`src/catalogue/groove.ts`](../../src/catalogue/groove.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://www.groovehq.com/docs>
- Id: `groove`, imported from `0-integrations/catalogue/groove`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.groovehq.com/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Private access token | the person, secret |  |  | Your account's private access token, in the API section of the account settings; only an admin can see it. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.tickets.list(…)`

`GET /tickets` · [docs](<https://www.groovehq.com/docs/tickets>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `assignee` | query | a string | no | An agent's email, or unassigned. |
| `customer` | query | a string | no | A customer's email or id. |
| `state` | query | a string, one of `unread`, `opened`, `pending`, `closed`, `spam` | no |  |
| `folder` | query | an integer | no |  |
| `per_page` | query | an integer | no | 25 by default, at most 50. |

Yields each record: an object with `number` (an integer), `title?` (any JSON value), `summary?` (a string), `priority?` (any JSON value), `tags?` (a list, each a string), `href?` (a string), `created_at?` (a string), `updated_at?` (a string).

Paged (`page`), read with `for await`.

### `api.tickets.get(…)`

`GET /tickets/{ticket_number}` · [docs](<https://www.groovehq.com/docs/tickets>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket_number` | path | an integer | yes |  |

Returns an object with `ticket` (an object with `number` (an integer), `title?` (any JSON value), `summary?` (a string), `priority?` (any JSON value), `tags?` (a list, each a string), `href?` (a string), `created_at?` (a string), `updated_at?` (a string)).

### `api.tickets.create(…)`

`POST /tickets` · [docs](<https://www.groovehq.com/docs/tickets>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `body` | body | a string | yes | The first message. |
| `from` | body | a string | yes | The email of the agent or customer who sent it. |
| `to` | body | a string | yes | The email of the customer or mailbox it is addressed to. |
| `mailbox` | body | a string | no | A mailbox's email or id; the primary mailbox by default. |
| `assignee` | body | a string | no | An agent's email. |
| `subject` | body | a string | no |  |
| `state` | body | a string, one of `unread`, `opened`, `pending`, `closed` | no |  |
| `tags` | body | a list, each a string | no |  |
| `note` | body | a boolean | no | true adds it as a private note. |
| `send_copy_to_customer` | body | a boolean | no | true emails it to the customer; false by default. |
| `skip_notifications` | body | a boolean | no | true skips every agent notification. |

Returns an object with `ticket` (an object with `number` (an integer), `title?` (any JSON value), `summary?` (a string), `priority?` (any JSON value), `tags?` (a list, each a string), `href?` (a string), `created_at?` (a string), `updated_at?` (a string)).

### `api.tickets.update(…)`

`PUT /tickets/{ticket_number}/state` · [docs](<https://www.groovehq.com/docs/tickets>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket_number` | path | an integer | yes |  |
| `state` | body | a string, one of `unread`, `opened`, `pending`, `closed` | yes |  |

Returns the answer as the provider sends it, or `null` when it is empty.

### `api.messages.list(…)`

`GET /tickets/{ticket_number}/messages` · [docs](<https://www.groovehq.com/docs/messages>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket_number` | path | an integer | yes |  |
| `per_page` | query | an integer | no | 25 by default, at most 50. |

Yields each record: an object with `href?` (a string), `note?` (a boolean), `body?` (any JSON value), `plain_text_body?` (any JSON value), `created_at?` (a string), `updated_at?` (a string).

Paged (`page`), read with `for await`.

### `api.messages.create(…)`

`POST /tickets/{ticket_number}/messages` · [docs](<https://www.groovehq.com/docs/messages>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket_number` | path | an integer | yes |  |
| `body` | body | a string | yes |  |
| `skip_unread_ticket` | body | a boolean | no | true keeps the ticket from turning unread. |
| `note` | body | a boolean | no | true adds it as a private note. |
| `send_copy_to_customer` | body | a boolean | no | true emails it to the customer; false by default. |
| `skip_notifications` | body | a boolean | no | true skips every agent notification. |

Returns an object with `message` (an object with `href?` (a string), `note?` (a boolean), `body?` (any JSON value), `plain_text_body?` (any JSON value), `created_at?` (a string), `updated_at?` (a string)).

### `api.customers.list(…)`

`GET /customers` · [docs](<https://www.groovehq.com/docs/customers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 25 by default, at most 50. |

Yields each record: an object with `email?` (a string), `name?` (a string), `company_name?` (a string), `phone_number?` (a string), `title?` (a string), `href?` (a string).

Paged (`page`), read with `for await`.
