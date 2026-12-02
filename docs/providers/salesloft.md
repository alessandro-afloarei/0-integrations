# Salesloft

Generated from [`src/catalogue/salesloft.ts`](../../src/catalogue/salesloft.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.salesloft.com/docs/platform/api-basics/oauth-authentication/>
- Id: `salesloft`, imported from `0-integrations/catalogue/salesloft`
- Categories: sales
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.salesloft.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.salesloft` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://accounts.salesloft.com/oauth/authorize`; the code is exchanged at `https://accounts.salesloft.com/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

Before consenting, the person reads: “Its cadence permission also lets it create and import cadences, activate draft ones, archive cadences in bulk, add many people to a cadence at once (its steps may email them) and record ongoing actions; its people permission also creates and changes person stages.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/salesloft`.
- Scopes asked: `people:read`, `people:write`, `cadences:read`, `cadences:write`.
- Refresh: a grant with a refresh token is refreshed at `https://accounts.salesloft.com/oauth/token`.
- Revoke: none declared.

### Key

Offered in place of the first sign-in by `signInWith(salesloft, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Salesloft account: Salesloft makes API keys for customers, and an app for other people connects with the OAuth 2 sign-in. Give the key the people:read, people:write, cadences:read and cadences:write scopes. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.cadences.list(…)`

`GET /v2/cadences` · [docs](<https://developers.salesloft.com/docs/api/cadences-index/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 1 to 100, 25 by default. |

Yields each record: an object with `id` (an integer), `name?` (a string), `current_state?` (a string), `archived?` (a boolean), `owner?` (an object with `id?` (an integer)), `created_at?` (a string), `updated_at?` (a string).

Paged (`page`), read with `for await`.

### `api.people.list(…)`

`GET /v2/people` · [docs](<https://developers.salesloft.com/docs/api/people-index/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 1 to 100, 25 by default. |

Yields each record: an object with `id` (an integer), `display_name?` (a string), `email_address?` (a string), `account?` (an object with `id?` (an integer)), `owner?` (an object with `id?` (an integer)), `created_at?` (a string), `updated_at?` (a string).

Paged (`page`), read with `for await`.

### `api.people.get(…)`

`GET /v2/people/{id}` · [docs](<https://developers.salesloft.com/docs/api/people-show/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (an integer), `display_name?` (a string), `email_address?` (a string), `account?` (an object with `id?` (an integer)), `owner?` (an object with `id?` (an integer)), `created_at?` (a string), `updated_at?` (a string)), or `null` when it is not found.

### `api.people.create(…)`

`POST /v2/people` · [docs](<https://developers.salesloft.com/docs/api/people-create/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `first_name` | body | a string | no |  |
| `last_name` | body | a string | no |  |
| `title` | body | a string | no |  |
| `phone` | body | a string | no |  |
| `account_id` | body | an integer | no |  |
| `owner_id` | body | an integer | no |  |
| `email_address` | body | a string | no |  |

Give every argument of at least one set: `email_address`; or `phone`; or `last_name`.

Returns an object with `data` (an object with `id` (an integer), `display_name?` (a string), `email_address?` (a string), `account?` (an object with `id?` (an integer)), `owner?` (an object with `id?` (an integer)), `created_at?` (a string), `updated_at?` (a string)).

### `api.people.update(…)`

`PUT /v2/people/{id}` · [docs](<https://developers.salesloft.com/docs/api/people-update/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `email_address` | body | a string | no |  |
| `first_name` | body | a string | no |  |
| `last_name` | body | a string | no |  |
| `title` | body | a string | no |  |
| `phone` | body | a string | no |  |
| `account_id` | body | an integer | no |  |
| `owner_id` | body | an integer | no |  |

Returns an object with `data` (an object with `id` (an integer), `display_name?` (a string), `email_address?` (a string), `account?` (an object with `id?` (an integer)), `owner?` (an object with `id?` (an integer)), `created_at?` (a string), `updated_at?` (a string)).

### `api.cadenceMemberships.create(…)`

`POST /v2/cadence_memberships` · sent as `multipart/form-data` · [docs](<https://developers.salesloft.com/docs/api/cadence-memberships-create/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `person_id` | query | an integer | yes | A person the user can see. |
| `cadence_id` | query | an integer | yes | A cadence the user can see. |

Returns an object with `data` (an object with `id` (an integer), `current_state?` (a string), `person?` (an object with `id?` (an integer)), `cadence?` (an object with `id?` (an integer)), `added_at?` (a string), `created_at?` (a string), `updated_at?` (a string)).

## Webhook

HMAC-SHA1 of the raw body, hex, in the `x-salesloft-signature` header.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/salesloft`.
