# Salesloft

Generated from [`src/catalogue/salesloft.ts`](../../src/catalogue/salesloft.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `salesloft`, imported from `0-integrations/catalogue/salesloft`
- Categories: sales
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.salesloft.com/docs/platform/api-basics/oauth-authentication/
- Base URL: `https://api.salesloft.com`

## Sign-in

### OAuth 2

The person consents at `https://accounts.salesloft.com/oauth/authorize`; the code is exchanged at `https://accounts.salesloft.com/oauth/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Salesloft account: Salesloft makes API keys for customers, and an app for other people connects with the OAuth 2 sign-in. Give the key the people:read, people:write, cadences:read and cadences:write scopes. |

Before consenting, the person reads: “Its cadence permission also lets it create and import cadences, activate draft ones, archive cadences in bulk, add many people to a cadence at once (its steps may email them) and record ongoing actions; its people permission also creates and changes person stages.”

- Scopes asked: `people:read`, `people:write`, `cadences:read`, `cadences:write`.
- Refresh: a grant with a refresh token is refreshed at `https://accounts.salesloft.com/oauth/token`.
- Revoke: none declared.

```ts
import { salesloft } from '0-integrations/catalogue/salesloft';

// In integrations({ ... }):
entries: [salesloft],
oauth: { salesloft: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/salesloft; the person starts with a form posted to https://app.example.com/api/integrations/connect/salesloft.
const api = await app.open(salesloft, connectionId, owner);
const answer = await api?.cadences.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Salesloft account: Salesloft makes API keys for customers, and an app for other people connects with the OAuth 2 sign-in. Give the key the people:read, people:write, cadences:read and cadences:write scopes. |

```ts
import { salesloft } from '0-integrations/catalogue/salesloft';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(salesloft, 'key')],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/salesloft.
const api = await app.open(salesloft, connectionId, owner);
const answer = await api?.cadences.list();
```

## Operations

A key ending in `?` may be missing or null.

### `cadences.list`

`GET /v2/cadences` · [docs](https://developers.salesloft.com/docs/api/cadences-index/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 1 to 100, 25 by default. |

Returns an object with `data` (a list, each an object with `id` (an integer), `name?` (a string), `current_state?` (a string), `archived?` (a boolean), `owner?` (an object with `id?` (an integer)), `created_at?` (a string), `updated_at?` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `people.list`

`GET /v2/people` · [docs](https://developers.salesloft.com/docs/api/people-index/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 1 to 100, 25 by default. |

Returns an object with `data` (a list, each an object with `id` (an integer), `display_name?` (a string), `email_address?` (a string), `account?` (an object with `id?` (an integer)), `owner?` (an object with `id?` (an integer)), `created_at?` (a string), `updated_at?` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `people.get`

`GET /v2/people/{id}` · [docs](https://developers.salesloft.com/docs/api/people-show/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (an integer), `display_name?` (a string), `email_address?` (a string), `account?` (an object with `id?` (an integer)), `owner?` (an object with `id?` (an integer)), `created_at?` (a string), `updated_at?` (a string)), or null when it is not found.

### `people.create`

`POST /v2/people` · [docs](https://developers.salesloft.com/docs/api/people-create/)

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

### `people.update`

`PUT /v2/people/{id}` · [docs](https://developers.salesloft.com/docs/api/people-update/)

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

### `cadenceMemberships.create`

`POST /v2/cadence_memberships` · [docs](https://developers.salesloft.com/docs/api/cadence-memberships-create/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `person_id` | query | an integer | yes | A person the user can see. |
| `cadence_id` | query | an integer | yes | A cadence the user can see. |

Returns an object with `data` (an object with `id` (an integer), `current_state?` (a string), `person?` (an object with `id?` (an integer)), `cadence?` (an object with `id?` (an integer)), `added_at?` (a string), `created_at?` (a string), `updated_at?` (a string)).

## Webhook

HMAC-SHA1 of the raw body, hex, in the `x-salesloft-signature` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/salesloft` once `webhooks: { secrets: { salesloft: secret } }` holds the secret.
