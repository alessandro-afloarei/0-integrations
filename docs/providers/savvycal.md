# SavvyCal

Generated from [`src/catalogue/savvycal.ts`](../../src/catalogue/savvycal.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `savvycal`, imported from `0-integrations/catalogue/savvycal`
- Categories: calendar
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.savvycal.com/developers/authentication
- Base URL: `https://api.savvycal.com`

## Sign-in

### OAuth 2

The person consents at `https://savvycal.com/oauth/authorize`; the code is exchanged at `https://savvycal.com/oauth/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Personal access token | the person, secret |  |  | For testing and controlling your own SavvyCal account (pt_secret_…, from Developer Settings): an app acting for other people connects with the OAuth 2 sign-in. |

- Scopes asked: —.
- Refresh: a grant with a refresh token is refreshed at `https://savvycal.com/oauth/token`.
- Revoke: none declared.

```ts
import { savvycal } from '0-integrations/catalogue/savvycal';

// In integrations({ ... }):
entries: [savvycal],
oauth: { savvycal: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/savvycal; the person starts with a form posted to https://app.example.com/api/integrations/connect/savvycal.
const api = await app.open(savvycal, connectionId, owner);
const answer = await api?.links.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Personal access token | the person, secret |  |  | For testing and controlling your own SavvyCal account (pt_secret_…, from Developer Settings): an app acting for other people connects with the OAuth 2 sign-in. |

```ts
import { savvycal } from '0-integrations/catalogue/savvycal';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(savvycal, 'key')],

// The person's form posts { secret: { accessToken } } to https://app.example.com/api/integrations/connect/savvycal.
const api = await app.open(savvycal, connectionId, owner);
const answer = await api?.links.list();
```

## Operations

A key ending in `?` may be missing or null.

### `links.list`

`GET /v1/links` · [docs](https://docs.savvycal.com/developers/v1/api/list-scheduling-links)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `state` | query | a string, one of `active`, `pending`, `disabled`, `archived` | no | Active, pending and disabled links when left out. |
| `limit` | query | an integer | no | 20 by default, at most 100. |

Returns an object with `entries` (a list, each an object with `id` (a string), `name` (a string), `slug` (a string), `state` (a string), `default_duration` (an integer), `private_name?` (a string), `description?` (a string)).

Paged (`cursor`): a walk reads the records at `entries`.

### `events.list`

`GET /v1/events` · [docs](https://docs.savvycal.com/developers/v1/api/list-events)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `link` | query | a string | no | A link ID, or any (the default). |
| `period` | query | a string, one of `past`, `upcoming`, `fixed`, `all` | no | upcoming by default; fixed filters by time only with both from and until. |
| `from` | query | a string | no | YYYY-MM-DD, the first day, with period fixed. |
| `until` | query | a string | no | YYYY-MM-DD, the last day, with period fixed. |
| `time_zone` | query | a string | no | An IANA zone for from and until; your own by default. |
| `state` | query | a string, one of `all`, `any`, `confirmed`, `canceled`, `awaiting_reschedule`, `awaiting_checkout`, `checkout_expired`, `awaiting_approval`, `declined`, `tentative` | no |  |
| `limit` | query | an integer | no | 20 by default, at most 100. |

Returns an object with `entries` (a list, each an object with `id` (a string), `summary` (a string), `state` (a string), `start_at` (a string), `end_at` (a string), `url` (a string), `created_at` (a string), `link?` (an object with `id?` (a string))).

Paged (`cursor`): a walk reads the records at `entries`.

### `events.get`

`GET /v1/events/{event_id}` · [docs](https://docs.savvycal.com/developers/v1/api/get-event)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `event_id` | path | a string | yes | The event's ID or UUID. |

Returns an object with `id` (a string), `summary` (a string), `state` (a string), `start_at` (a string), `end_at` (a string), `url` (a string), `created_at` (a string), `link?` (an object with `id?` (a string)), or null when it is not found.

### `events.create`

`POST /v1/links/{link_id}/events` · [docs](https://docs.savvycal.com/developers/v1/api/create-event)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `link_id` | path | a string | yes |  |
| `email` | body | a string | yes |  |
| `start_at` | body | a string | yes |  |
| `end_at` | body | a string | yes |  |
| `time_zone` | body | a string | yes |  |
| `display_name` | body | a string | no | The full name, on a link that asks for one name. |
| `first_name` | body | a string | no | On a link that asks for first and last name separately; other links ignore it. |
| `last_name` | body | a string | no | On a link that asks for first and last name separately; other links ignore it. |
| `phone_number` | body | a string | no |  |
| `fields` | body | any JSON value | no | Answers to the link's custom fields. |

Give every argument of at least one set: `display_name`; or `first_name` and `last_name`.

Returns an object with `id` (a string), `summary` (a string), `state` (a string), `start_at` (a string), `end_at` (a string), `url` (a string), `created_at` (a string), `link?` (an object with `id?` (a string)).
