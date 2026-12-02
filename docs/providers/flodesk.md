# Flodesk

Generated from [`src/catalogue/flodesk.ts`](../../src/catalogue/flodesk.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `flodesk`, imported from `0-integrations/catalogue/flodesk`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.flodesk.com/#section/Authentication
- Base URL: `https://api.flodesk.com/v1`

## Sign-in

### OAuth 2

The person consents at `https://api.flodesk.com/oauth2/authorize`; the code is exchanged at `https://api.flodesk.com/oauth2/token`.

Before consenting, the person reads: “Flodesk issues this app's client once it accepts the app as a partner integration. Approving gives the app full access to all API resources of your Flodesk account (its one scope, all).”

- Scopes asked: —.
- Refresh: a grant with a refresh token is refreshed at `https://api.flodesk.com/oauth2/token`.
- Revoke: none declared.

```ts
import { flodesk } from '0-integrations/catalogue/flodesk';

// In integrations({ ... }):
entries: [flodesk],
oauth: { flodesk: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/flodesk; the person starts with a form posted to https://app.example.com/api/integrations/connect/flodesk.
const api = await app.open(flodesk, connectionId, owner);
const answer = await api?.segments.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Flodesk account: Flodesk requires OAuth 2 of a partner integration that other members authorize. Create it under My Account, Integrations, API keys, on a paid plan; it is shown once and grants full access to your Flodesk account. |

```ts
import { flodesk } from '0-integrations/catalogue/flodesk';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(flodesk, 'key')],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/flodesk.
const api = await app.open(flodesk, connectionId, owner);
const answer = await api?.segments.list();
```

## Operations

A key ending in `?` may be missing or null.

### `segments.list`

`GET /segments` · [docs](https://developers.flodesk.com/#tag/segment/operation/listSegments)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 20 by default, at most 100. |

Returns an object with `data` (a list, each an object with `id` (a string), `name?` (a string), `segment_type?` (a string), `total_active_subscribers?` (an integer), `color?` (a string), `created_at?` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `subscribers.list`

`GET /subscribers` · [docs](https://developers.flodesk.com/#tag/subscriber/operation/listSubscribers)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 20 by default, at most 100. |
| `status` | query | a string, one of `active`, `unsubscribed`, `unconfirmed`, `bounced`, `complained`, `cleaned`, `archived` | no |  |
| `segment_id` | query | a string | no | Only subscribers added to this segment. |

Returns an object with `data` (a list, each an object with `id` (a string), `email?` (a string), `status?` (a string), `first_name?` (a string), `last_name?` (a string), `source?` (a string), `segments?` (a list, each an object with `id?` (a string), `name?` (a string)), `created_at?` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `subscribers.get`

`GET /subscribers/{id_or_email}` · [docs](https://developers.flodesk.com/#tag/subscriber/operation/retrieveSubscriber)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id_or_email` | path | a string | yes | The subscriber's id or email address. |

Returns an object with `id` (a string), `email?` (a string), `status?` (a string), `first_name?` (a string), `last_name?` (a string), `source?` (a string), `segments?` (a list, each an object with `id?` (a string), `name?` (a string)), `created_at?` (a string), or null when it is not found.

### `subscribers.create`

`POST /subscribers` · [docs](https://developers.flodesk.com/#tag/subscriber/operation/createOrUpdateSubscriber)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | a string | no |  |
| `id` | body | a string | no |  |
| `first_name` | body | a string | no |  |
| `last_name` | body | a string | no |  |
| `custom_fields` | body | any JSON value | no | Text values keyed by each custom field's key. |
| `double_optin` | body | `false` | no | Fixed to false: "Whether or not to require the subscriber to confirm subscription via email". |

Give every argument of at least one set: `email`; or `id`.

Returns an object with `id` (a string), `email?` (a string), `status?` (a string), `first_name?` (a string), `last_name?` (a string), `source?` (a string), `segments?` (a list, each an object with `id?` (a string), `name?` (a string)), `created_at?` (a string).
