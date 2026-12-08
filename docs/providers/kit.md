# Kit

Generated from [`src/catalogue/kit.ts`](../../src/catalogue/kit.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.kit.com/api-reference/authentication>
- Id: `kit`, imported from `0-integrations/catalogue/kit`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.kit.com/v4`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.kit` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://api.kit.com/v4/oauth/authorize`; the code is exchanged at `https://api.kit.com/v4/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

Before consenting, the person reads: “Your Kit plan must be one that can install apps.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/kit`.
- Scopes asked: none.
- Refresh: a grant with a refresh token is refreshed at `https://api.kit.com/v4/oauth/token`.
- Revoke: a request the app's OAuth client signs, `POST https://api.kit.com/v4/oauth/revoke`, with the access token; `{clientId}` is the app's OAuth client id.

### Key

Offered in place of the first sign-in by `signInWith(kit, 'key')` in `entries`.

The person enters a key, sent on every call in the `x-kit-api-key` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | V4 API key | the person, secret |  |  | For your own Kit account, from the Developer tab of your account settings: Kit supports no app that relies on API keys, and an app for other creators connects with the OAuth 2 sign-in. The account's plan must be eligible for the API. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.tags.list(…)`

`GET /tags` · [docs](<https://developers.kit.com/api-reference/tags/list-tags>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 500 by default, at most 1000. |

Yields each record: an object with `id` (an integer), `name` (a string), `created_at` (a string).

Paged (`cursor`), read with `for await`.

### `api.subscribers.list(…)`

`GET /subscribers` · [docs](<https://developers.kit.com/api-reference/subscribers/list-subscribers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email_address` | query | a string | no |  |
| `status` | query | a string, one of `active`, `inactive`, `bounced`, `complained`, `cancelled`, `all` | no | active by default. |
| `per_page` | query | an integer | no | 500 by default, at most 1000. |

Yields each record: an object with `id` (an integer), `first_name?` (a string), `email_address` (a string), `state` (a string), `created_at` (a string), `fields?` (any JSON value).

Paged (`cursor`), read with `for await`.

### `api.subscribers.get(…)`

`GET /subscribers/{id}` · [docs](<https://developers.kit.com/api-reference/subscribers/get-a-subscriber>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `subscriber` (an object with `id` (an integer), `first_name?` (a string), `email_address` (a string), `state` (a string), `created_at` (a string), `fields?` (any JSON value)), or `null` when it is not found.

### `api.subscribers.create(…)`

`POST /subscribers` · [docs](<https://developers.kit.com/api-reference/subscribers/create-a-subscriber>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email_address` | body | a string | yes |  |
| `first_name` | body | a string | no |  |
| `fields` | body | any JSON value | no | Custom field values keyed by each custom field's key. |
| `state` | body | a string, one of `active`, `inactive`, `cancelled`, `bounced` | no | The state a new subscriber is created in, active by default; complained is not offered. An existing subscriber's state is not changed: "Updating the subscriber state with this endpoint is not supported". |

Returns an object with `subscriber` (an object with `id` (an integer), `first_name?` (a string), `email_address` (a string), `state` (a string), `created_at` (a string), `fields?` (any JSON value)).

### `api.subscribers.update(…)`

`PUT /subscribers/{id}` · [docs](<https://developers.kit.com/api-reference/subscribers/update-a-subscriber>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |
| `email_address` | body | a string | yes |  |
| `first_name` | body | a string | no |  |
| `fields` | body | any JSON value | no | Custom field values keyed by each custom field's key. |

Returns an object with `subscriber` (an object with `id` (an integer), `first_name?` (a string), `email_address` (a string), `state` (a string), `created_at` (a string), `fields?` (any JSON value)).

### `api.broadcasts.list(…)`

`GET /broadcasts` · [docs](<https://developers.kit.com/api-reference/broadcasts/list-broadcasts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | a string, one of `draft`, `scheduled`, `sending`, `completed`, `aborted` | no |  |
| `per_page` | query | an integer | no | 500 by default, at most 1000. |

Yields each record: an object with `id` (an integer), `subject?` (a string), `public?` (a boolean), `published_at?` (a string), `send_at?` (a string), `public_url?` (a string), `created_at?` (a string), `status?` (a string).

Paged (`cursor`), read with `for await`.

### `api.broadcasts.get(…)`

`GET /broadcasts/{id}` · [docs](<https://developers.kit.com/api-reference/broadcasts/get-a-broadcast>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `broadcast` (an object with `id` (an integer), `subject?` (a string), `public?` (a boolean), `published_at?` (a string), `send_at?` (a string), `public_url?` (a string), `created_at?` (a string), `status?` (a string)), or `null` when it is not found.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}`, hex, in the `x-kit-signature` header, any of its `v1` pieces.
The timestamp, in the `t` piece, is checked for age.
Each delivery is deduped on the body's `id`, each event of `events` on its own; an event without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/kit`.
