# Zendesk

Generated from [`src/catalogue/zendesk.ts`](../../src/catalogue/zendesk.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.zendesk.com/api-reference/introduction/security-and-auth/>
- Id: `zendesk`, imported from `0-integrations/catalogue/zendesk`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{subdomain}.zendesk.com/api/v2`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.zendesk` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://{subdomain}.zendesk.com/oauth/authorizations/new`; the code is exchanged at `https://{subdomain}.zendesk.com/oauth/tokens`; the access token is sent on every call as a Bearer token in `authorization`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `subdomain` | Zendesk subdomain | the person |  |  | The part before .zendesk.com in your Zendesk address: your core subdomain, not a host-mapped one. |

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/zendesk`.
- Scopes asked: `tickets:read`, `tickets:write`, `users:read`; each must be granted.
- Refresh: a grant with a refresh token is refreshed at `https://{subdomain}.zendesk.com/oauth/tokens`.
- Revoke: a call carrying the access token, `DELETE /oauth/tokens/current.json`.

### Key

Offered in place of the first sign-in by `signInWith(zendesk, 'key')` in `entries`.

The person enters a key, sent on every call by HTTP Basic, user `{email}/token` and password `{token}`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `subdomain` | Zendesk subdomain | the person |  |  | The part before .zendesk.com in your Zendesk address: your core subdomain, not a host-mapped one. |
| `email` | Email address | the person |  |  | The email address of the agent or admin you sign in as: the token acts with that user's role. |
| `apiToken` | API token | the person, secret |  |  | For your own Zendesk instance: an app for other Zendesk customers connects with the OAuth 2 sign-in, as Zendesk requires. An admin makes it in Admin Center under Apps and integrations, APIs, Zendesk API. Zendesk has deprecated API tokens. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.tickets.list(…)`

`GET /tickets` · [docs](<https://developer.zendesk.com/api-reference/ticketing/tickets/tickets/#list-tickets>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[size]` | query | an integer | yes | Records per page, at most 100. Sending it pages by cursor. |
| `external_id` | query | a string | no |  |
| `sort` | query | a string | no | updated\_at, id or status; a leading - sorts descending. |

Yields each record: an object with `id` (an integer), `subject?` (a string), `status?` (a string), `priority?` (a string), `requester_id?` (an integer), `assignee_id?` (an integer), `created_at?` (a string), `updated_at?` (a string).

Paged (`cursor`), read with `for await`.

### `api.tickets.get(…)`

`GET /tickets/{ticket_id}` · [docs](<https://developer.zendesk.com/api-reference/ticketing/tickets/tickets/#show-ticket>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket_id` | path | an integer | yes |  |

Returns an object with `ticket` (an object with `id` (an integer), `subject?` (a string), `status?` (a string), `priority?` (a string), `requester_id?` (an integer), `assignee_id?` (an integer), `created_at?` (a string), `updated_at?` (a string)).

### `api.tickets.create(…)`

`POST /tickets` · [docs](<https://developer.zendesk.com/api-reference/ticketing/tickets/tickets/#create-ticket>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket` | body | an object with `comment` (an object with `body?` (a string), `html_body?` (a string), `public?` (a boolean)), `subject?` (a string), `status?` (a string), `priority?` (a string), `type?` (a string), `requester_id?` (an integer), `requester?` (any JSON value), `assignee_id?` (an integer), `group_id?` (an integer), `tags?` (a list, each a string), `external_id?` (a string) | yes | The comment is the reply: `comment.public: false` keeps it an internal note, and the first comment's `public` holds for later ones unless changed. `status` is new, open, pending, hold, solved or closed; `priority` urgent, high, normal or low; `tags` replaces the ticket's tags. |

Returns an object with `ticket` (an object with `id` (an integer), `subject?` (a string), `status?` (a string), `priority?` (a string), `requester_id?` (an integer), `assignee_id?` (an integer), `created_at?` (a string), `updated_at?` (a string)).

### `api.tickets.update(…)`

`PUT /tickets/{ticket_id}` · [docs](<https://developer.zendesk.com/api-reference/ticketing/tickets/tickets/#update-ticket>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket_id` | path | an integer | yes |  |
| `ticket` | body | an object with `comment?` (an object with `body?` (a string), `html_body?` (a string), `public?` (a boolean)), `subject?` (a string), `status?` (a string), `priority?` (a string), `type?` (a string), `requester_id?` (an integer), `requester?` (any JSON value), `assignee_id?` (an integer), `group_id?` (an integer), `tags?` (a list, each a string), `external_id?` (a string) | yes | The comment is the reply: `comment.public: false` keeps it an internal note, and the first comment's `public` holds for later ones unless changed. `status` is new, open, pending, hold, solved or closed; `priority` urgent, high, normal or low; `tags` replaces the ticket's tags. |

Returns an object with `ticket` (an object with `id` (an integer), `subject?` (a string), `status?` (a string), `priority?` (a string), `requester_id?` (an integer), `assignee_id?` (an integer), `created_at?` (a string), `updated_at?` (a string)).

### `api.comments.list(…)`

`GET /tickets/{ticket_id}/comments` · [docs](<https://developer.zendesk.com/api-reference/ticketing/tickets/ticket_comments/#list-comments>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket_id` | path | an integer | yes |  |
| `page[size]` | query | an integer | yes | Records per page, at most 100. Sending it pages by cursor. |

Yields each record: an object with `id` (an integer), `type?` (a string), `author_id?` (an integer), `body?` (any JSON value), `public?` (a boolean), `created_at?` (a string).

Paged (`cursor`), read with `for await`.

### `api.users.list(…)`

`GET /users` · [docs](<https://developer.zendesk.com/api-reference/ticketing/users/users/#list-users>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[size]` | query | an integer | yes | Records per page, at most 100. Sending it pages by cursor. |
| `role` | query | a string | no | end-user, agent, admin or a custom role name. |

Yields each record: an object with `id` (an integer), `name?` (a string), `email?` (a string), `role?` (a string), `organization_id?` (an integer), `active?` (a boolean), `created_at?` (a string), `updated_at?` (a string).

Paged (`cursor`), read with `for await`.

### `api.users.search(…)`

`GET /users/search` · [docs](<https://developer.zendesk.com/api-reference/ticketing/users/users/#search-users>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | a string | no | Zendesk search syntax: part or all of a name, email address, notes or phone. |
| `external_id` | query | a string | no |  |

Yields each record: an object with `id` (an integer), `name?` (a string), `email?` (a string), `role?` (a string), `organization_id?` (an integer), `active?` (a boolean), `created_at?` (a string), `updated_at?` (a string).

Paged (`nextUrl`), read with `for await`.

## Webhook

HMAC-SHA256 of `{timestamp}{body}`, base64, in the `x-zendesk-webhook-signature` header.
The timestamp, in the `x-zendesk-webhook-signature-timestamp` header, is checked for age.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/zendesk`.
