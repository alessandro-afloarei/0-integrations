# Kit

Generated from [`src/catalogue/kit.ts`](../../src/catalogue/kit.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `kit`, imported from `0-integrations/catalogue/kit`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.kit.com/api-reference/authentication
- Base URL: `https://api.kit.com/v4`

## Sign-in

### OAuth 2

The person consents at `https://api.kit.com/v4/oauth/authorize`; the code is exchanged at `https://api.kit.com/v4/oauth/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | V4 API key | the person, secret |  |  | For your own Kit account, from the Developer tab of your account settings: Kit supports no app that relies on API keys, and an app for other creators connects with the OAuth 2 sign-in. The account's plan must be eligible for the API. |

Before consenting, the person reads: “Your Kit plan must be one that can install apps.”

- Scopes asked: —.
- Refresh: a grant with a refresh token is refreshed at `https://api.kit.com/v4/oauth/token`.
- Revoke: a request the app's OAuth client signs, `POST https://api.kit.com/v4/oauth/revoke`, with the access token.

```ts
import { kit } from '0-integrations/catalogue/kit';

// In integrations({ ... }):
entries: [kit],
oauth: { kit: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/kit; the person starts with a form posted to https://app.example.com/api/integrations/connect/kit.
const api = await app.open(kit, connectionId, owner);
const answer = await api?.tags.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | V4 API key | the person, secret |  |  | For your own Kit account, from the Developer tab of your account settings: Kit supports no app that relies on API keys, and an app for other creators connects with the OAuth 2 sign-in. The account's plan must be eligible for the API. |

```ts
import { kit } from '0-integrations/catalogue/kit';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(kit, 'key')],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/kit.
const api = await app.open(kit, connectionId, owner);
const answer = await api?.tags.list();
```

## Operations

A key ending in `?` may be missing or null.

### `tags.list`

`GET /tags` · [docs](https://developers.kit.com/api-reference/tags/list-tags)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 500 by default, at most 1000. |

Returns an object with `tags` (a list, each an object with `id` (an integer), `name` (a string), `created_at` (a string)).

Paged (`cursor`): a walk reads the records at `tags`.

### `subscribers.list`

`GET /subscribers` · [docs](https://developers.kit.com/api-reference/subscribers/list-subscribers)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email_address` | query | a string | no |  |
| `status` | query | a string, one of `active`, `inactive`, `bounced`, `complained`, `cancelled`, `all` | no | active by default. |
| `per_page` | query | an integer | no | 500 by default, at most 1000. |

Returns an object with `subscribers` (a list, each an object with `id` (an integer), `first_name?` (a string), `email_address` (a string), `state` (a string), `created_at` (a string), `fields?` (any JSON value)).

Paged (`cursor`): a walk reads the records at `subscribers`.

### `subscribers.get`

`GET /subscribers/{id}` · [docs](https://developers.kit.com/api-reference/subscribers/get-a-subscriber)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `subscriber` (an object with `id` (an integer), `first_name?` (a string), `email_address` (a string), `state` (a string), `created_at` (a string), `fields?` (any JSON value)), or null when it is not found.

### `subscribers.create`

`POST /subscribers` · [docs](https://developers.kit.com/api-reference/subscribers/create-a-subscriber)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email_address` | body | a string | yes |  |
| `first_name` | body | a string | no |  |
| `fields` | body | any JSON value | no | Custom field values keyed by each custom field's key. |
| `state` | body | a string, one of `active`, `inactive`, `cancelled`, `bounced` | no | The state a new subscriber is created in, active by default; complained is not offered. An existing subscriber's state is not changed: "Updating the subscriber state with this endpoint is not supported". |

Returns an object with `subscriber` (an object with `id` (an integer), `first_name?` (a string), `email_address` (a string), `state` (a string), `created_at` (a string), `fields?` (any JSON value)).

### `subscribers.update`

`PUT /subscribers/{id}` · [docs](https://developers.kit.com/api-reference/subscribers/update-a-subscriber)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |
| `email_address` | body | a string | yes |  |
| `first_name` | body | a string | no |  |
| `fields` | body | any JSON value | no | Custom field values keyed by each custom field's key. |

Returns an object with `subscriber` (an object with `id` (an integer), `first_name?` (a string), `email_address` (a string), `state` (a string), `created_at` (a string), `fields?` (any JSON value)).

### `broadcasts.list`

`GET /broadcasts` · [docs](https://developers.kit.com/api-reference/broadcasts/list-broadcasts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | a string, one of `draft`, `scheduled`, `sending`, `completed`, `aborted` | no |  |
| `per_page` | query | an integer | no | 500 by default, at most 1000. |

Returns an object with `broadcasts` (a list, each an object with `id` (an integer), `subject?` (a string), `public?` (a boolean), `published_at?` (a string), `send_at?` (a string), `public_url?` (a string), `created_at?` (a string), `status?` (a string)).

Paged (`cursor`): a walk reads the records at `broadcasts`.

### `broadcasts.get`

`GET /broadcasts/{id}` · [docs](https://developers.kit.com/api-reference/broadcasts/get-a-broadcast)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `broadcast` (an object with `id` (an integer), `subject?` (a string), `public?` (a boolean), `published_at?` (a string), `send_at?` (a string), `public_url?` (a string), `created_at?` (a string), `status?` (a string)), or null when it is not found.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}`, hex, in the `x-kit-signature` header, any of its `v1` pieces.
The timestamp, in the `t` piece, is checked for age.
Each delivery is deduped on `id`, each event of `events` on its own.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/kit` once `webhooks: { secrets: { kit: secret } }` holds the secret.
