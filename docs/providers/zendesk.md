# Zendesk

Generated from [`src/catalogue/zendesk.ts`](../../src/catalogue/zendesk.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `zendesk`, imported from `0-integrations/catalogue/zendesk`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.zendesk.com/api-reference/introduction/security-and-auth/
- Base URL: `https://{subdomain}.zendesk.com/api/v2`

## Sign-in

### OAuth 2

The person consents at `https://{subdomain}.zendesk.com/oauth/authorizations/new`; the code is exchanged at `https://{subdomain}.zendesk.com/oauth/tokens`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `subdomain` | Zendesk subdomain | the person |  |  | The part before .zendesk.com in your Zendesk address: your core subdomain, not a host-mapped one. |

- Scopes asked: `tickets:read`, `tickets:write`, `users:read`; each must be granted.
- Refresh: a grant with a refresh token is refreshed at `https://{subdomain}.zendesk.com/oauth/tokens`.
- Revoke: none declared.

```ts
import { zendesk } from '0-integrations/catalogue/zendesk';

// In integrations({ ... }):
entries: [zendesk],
oauth: { zendesk: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/zendesk; the person starts with a form posted to https://app.example.com/api/integrations/connect/zendesk.
const api = await app.open(zendesk, connectionId, owner);
const answer = await api?.tickets.list({ "page[size]": … });
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `subdomain` | Zendesk subdomain | the person |  |  | The part before .zendesk.com in your Zendesk address: your core subdomain, not a host-mapped one. |
| `email` | Email address | the person |  |  | The email address of the agent or admin you sign in as: the token acts with that user's role. |
| `apiToken` | API token | the person, secret |  |  | For your own Zendesk instance: an app for other Zendesk customers connects with the OAuth 2 sign-in, as Zendesk requires. An admin makes it in Admin Center under Apps and integrations, APIs, Zendesk API. Zendesk has deprecated API tokens. |

```ts
import { zendesk } from '0-integrations/catalogue/zendesk';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(zendesk, 'key')],

// The person's form posts { secret: { apiToken }, values: { subdomain, email } } to https://app.example.com/api/integrations/connect/zendesk.
const api = await app.open(zendesk, connectionId, owner);
const answer = await api?.tickets.list({ "page[size]": … });
```

## Operations

A key ending in `?` may be missing or null.

### `tickets.list`

`GET /tickets` · [docs](https://developer.zendesk.com/api-reference/ticketing/tickets/tickets/#list-tickets)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[size]` | query | an integer | yes | Records per page, at most 100. Sending it pages by cursor. |
| `external_id` | query | a string | no |  |
| `sort` | query | a string | no | updated_at, id or status; a leading - sorts descending. |

Returns an object with `tickets` (a list, each an object with `id` (an integer), `subject?` (a string), `status?` (a string), `priority?` (a string), `requester_id?` (an integer), `assignee_id?` (an integer), `created_at?` (a string), `updated_at?` (a string)).

Paged (`cursor`): a walk reads the records at `tickets`.

### `tickets.get`

`GET /tickets/{ticket_id}` · [docs](https://developer.zendesk.com/api-reference/ticketing/tickets/tickets/#show-ticket)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket_id` | path | an integer | yes |  |

Returns an object with `ticket` (an object with `id` (an integer), `subject?` (a string), `status?` (a string), `priority?` (a string), `requester_id?` (an integer), `assignee_id?` (an integer), `created_at?` (a string), `updated_at?` (a string)).

### `tickets.create`

`POST /tickets` · [docs](https://developer.zendesk.com/api-reference/ticketing/tickets/tickets/#create-ticket)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket` | body | an object with `comment` (an object with `body?` (a string), `html_body?` (a string), `public?` (a boolean)), `subject?` (a string), `status?` (a string), `priority?` (a string), `type?` (a string), `requester_id?` (an integer), `requester?` (any JSON value), `assignee_id?` (an integer), `group_id?` (an integer), `tags?` (a list, each a string), `external_id?` (a string) | yes | The comment is the reply: `comment.public: false` keeps it an internal note, and the first comment's `public` holds for later ones unless changed. `status` is new, open, pending, hold, solved or closed; `priority` urgent, high, normal or low; `tags` replaces the ticket's tags. |

Returns an object with `ticket` (an object with `id` (an integer), `subject?` (a string), `status?` (a string), `priority?` (a string), `requester_id?` (an integer), `assignee_id?` (an integer), `created_at?` (a string), `updated_at?` (a string)).

### `tickets.update`

`PUT /tickets/{ticket_id}` · [docs](https://developer.zendesk.com/api-reference/ticketing/tickets/tickets/#update-ticket)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket_id` | path | an integer | yes |  |
| `ticket` | body | an object with `comment?` (an object with `body?` (a string), `html_body?` (a string), `public?` (a boolean)), `subject?` (a string), `status?` (a string), `priority?` (a string), `type?` (a string), `requester_id?` (an integer), `requester?` (any JSON value), `assignee_id?` (an integer), `group_id?` (an integer), `tags?` (a list, each a string), `external_id?` (a string) | yes | The comment is the reply: `comment.public: false` keeps it an internal note, and the first comment's `public` holds for later ones unless changed. `status` is new, open, pending, hold, solved or closed; `priority` urgent, high, normal or low; `tags` replaces the ticket's tags. |

Returns an object with `ticket` (an object with `id` (an integer), `subject?` (a string), `status?` (a string), `priority?` (a string), `requester_id?` (an integer), `assignee_id?` (an integer), `created_at?` (a string), `updated_at?` (a string)).

### `comments.list`

`GET /tickets/{ticket_id}/comments` · [docs](https://developer.zendesk.com/api-reference/ticketing/tickets/ticket_comments/#list-comments)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket_id` | path | an integer | yes |  |
| `page[size]` | query | an integer | yes | Records per page, at most 100. Sending it pages by cursor. |

Returns an object with `comments` (a list, each an object with `id` (an integer), `type?` (a string), `author_id?` (an integer), `body?` (any JSON value), `public?` (a boolean), `created_at?` (a string)).

Paged (`cursor`): a walk reads the records at `comments`.

### `users.list`

`GET /users` · [docs](https://developer.zendesk.com/api-reference/ticketing/users/users/#list-users)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[size]` | query | an integer | yes | Records per page, at most 100. Sending it pages by cursor. |
| `role` | query | a string | no | end-user, agent, admin or a custom role name. |

Returns an object with `users` (a list, each an object with `id` (an integer), `name?` (a string), `email?` (a string), `role?` (a string), `organization_id?` (an integer), `active?` (a boolean), `created_at?` (a string), `updated_at?` (a string)).

Paged (`cursor`): a walk reads the records at `users`.

### `users.search`

`GET /users/search` · [docs](https://developer.zendesk.com/api-reference/ticketing/users/users/#search-users)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | a string | no | Zendesk search syntax: part or all of a name, email address, notes or phone. |
| `external_id` | query | a string | no |  |

Returns an object with `users` (a list, each an object with `id` (an integer), `name?` (a string), `email?` (a string), `role?` (a string), `organization_id?` (an integer), `active?` (a boolean), `created_at?` (a string), `updated_at?` (a string)).

Paged (`nextUrl`): a walk reads the records at `users`.

## Webhook

HMAC-SHA256 of `{timestamp}{body}`, base64, in the `x-zendesk-webhook-signature` header.
The timestamp, in the `x-zendesk-webhook-signature-timestamp` header, is checked for age.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/zendesk` once `webhooks: { secrets: { zendesk: secret } }` holds the secret.
