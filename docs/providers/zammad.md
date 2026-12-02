# Zammad

Generated from [`src/catalogue/zammad.ts`](../../src/catalogue/zammad.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `zammad`, imported from `0-integrations/catalogue/zammad`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.zammad.org/en/latest/api/intro.html
- Base URL: `https://{host}/api/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Zammad host | the person |  |  | The host name of your Zammad, without https://, with its port if it is not 443 (zammad.example.com:8443). A Zammad on plain HTTP (the zammad.conf a package installs, for local testing only), or with a certificate that is not publicly trusted, cannot connect. |
| `accessToken` | Personal access token | the person, secret |  |  | Create it in your profile (Avatar, Profile, Token Access) with the ticket.agent permission. An admin can switch token access off. |

```ts
import { zammad } from '0-integrations/catalogue/zammad';

// In integrations({ ... }):
entries: [zammad],

// The person's form posts { secret: { accessToken }, values: { host } } to https://app.example.com/api/integrations/connect/zammad.
const api = await app.open(zammad, connectionId, owner);
const answer = await api?.tickets.list({ per_page: … });
```

## Operations

A key ending in `?` may be missing or null.

### `tickets.list`

`GET /tickets` · [docs](https://docs.zammad.org/en/latest/api/ticket/index.html)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | yes | Objects per page; paging needs it, and Zammad caps it at a limit of its own. |

Returns a list, each an object with `id` (an integer), `number?` (a string), `title?` (a string), `state_id?` (an integer), `group_id?` (an integer), `customer_id?` (an integer), `created_at?` (a string), `updated_at?` (a string).

Paged (`page`): a walk reads each answer.

### `tickets.search`

`GET /tickets/search` · [docs](https://docs.zammad.org/en/latest/api/intro.html)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | a string | yes |  |
| `sort_by` | query | a string | no |  |
| `order_by` | query | a string, one of `asc`, `desc` | no |  |
| `per_page` | query | an integer | yes | Objects per page; paging needs it, and Zammad caps it at a limit of its own. |

Returns a list, each an object with `id` (an integer), `number?` (a string), `title?` (a string), `state_id?` (an integer), `group_id?` (an integer), `customer_id?` (an integer), `created_at?` (a string), `updated_at?` (a string).

Paged (`page`): a walk reads each answer.

### `tickets.get`

`GET /tickets/{id}` · [docs](https://docs.zammad.org/en/latest/api/ticket/index.html)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `number?` (a string), `title?` (a string), `state_id?` (an integer), `group_id?` (an integer), `customer_id?` (an integer), `created_at?` (a string), `updated_at?` (a string).

### `tickets.create`

`POST /tickets` · [docs](https://docs.zammad.org/en/latest/api/ticket/index.html)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `title` | body | a string | no |  |
| `group` | body | a string | no | A group's name. |
| `state` | body | a string | no | A state's name, such as new, open or closed (the entry does not check the value). |
| `priority` | body | a string | no | A priority's name, such as 3 high. |
| `article` | body | an object with `subject?` (a string), `body?` (a string), `type?` (a string), `sender?` (a string), `internal?` (a boolean) | no | A new article on the ticket. type: email, phone, note and more; sender: Agent, Customer or System (the page asks for Customer when the ticket is made on a customer's behalf); internal: true keeps the article to agents; an outgoing email article is still sent. |
| `x-zammad-suppress-notifications` | header | a boolean | no | true: no agent notifications (email and in-app); ignored for customers. |
| `customer` | body | a string | no | The customer's email address. |

Returns an object with `id` (an integer), `number?` (a string), `title?` (a string), `state_id?` (an integer), `group_id?` (an integer), `customer_id?` (an integer), `created_at?` (a string), `updated_at?` (a string).

### `tickets.update`

`PUT /tickets/{id}` · [docs](https://docs.zammad.org/en/latest/api/ticket/index.html)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |
| `title` | body | a string | no |  |
| `group` | body | a string | no | A group's name. |
| `state` | body | a string | no | A state's name, such as new, open or closed (the entry does not check the value). |
| `priority` | body | a string | no | A priority's name, such as 3 high. |
| `article` | body | an object with `subject?` (a string), `body?` (a string), `type?` (a string), `internal?` (a boolean) | no | A new article on the ticket. type: email, phone, note and more; internal: true keeps the article to agents; an outgoing email article is still sent. |
| `x-zammad-suppress-notifications` | header | a boolean | no | true: no agent notifications (email and in-app); ignored for customers. |

Returns an object with `id` (an integer), `number?` (a string), `title?` (a string), `state_id?` (an integer), `group_id?` (an integer), `customer_id?` (an integer), `created_at?` (a string), `updated_at?` (a string).

### `articles.list`

`GET /ticket_articles/by_ticket/{ticket_id}` · [docs](https://docs.zammad.org/en/latest/api/ticket/articles.html)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket_id` | path | an integer | yes |  |

Returns a list, each an object with `id` (an integer), `ticket_id?` (an integer), `type?` (a string), `sender?` (a string), `from?` (a string), `internal?` (a boolean), `body?` (any JSON value), `created_at?` (a string).

### `articles.create`

`POST /ticket_articles` · [docs](https://docs.zammad.org/en/latest/api/ticket/articles.html)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket_id` | body | an integer | no |  |
| `to` | body | a string | no |  |
| `subject` | body | a string | no |  |
| `body` | body | a string | no |  |
| `content_type` | body | a string, one of `text/html`, `text/plain` | no |  |
| `type` | body | a string | no | email: sent to `to`, or recorded as incoming, depending on the sender; note: an internal note; phone, web and more. |
| `internal` | body | a boolean | no | true keeps the article to agents; an outgoing email article is still sent. |

Returns an object with `id` (an integer), `ticket_id?` (an integer), `type?` (a string), `sender?` (a string), `from?` (a string), `internal?` (a boolean), `body?` (any JSON value), `created_at?` (a string).

### `users.list`

`GET /users` · [docs](https://docs.zammad.org/en/latest/api/user.html)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | yes | Objects per page; paging needs it, and Zammad caps it at a limit of its own. |

Returns a list, each an object with `id` (an integer), `login?` (a string), `firstname?` (a string), `lastname?` (a string), `email?` (a string), `organization_id?` (an integer), `created_at?` (a string), `updated_at?` (a string).

Paged (`page`): a walk reads each answer.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-hub-signature-256` header after `sha256=`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/zammad` once `webhooks: { secrets: { zammad: secret } }` holds the secret.
