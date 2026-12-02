# SavvyCal

Generated from [`src/catalogue/savvycal.ts`](../../src/catalogue/savvycal.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.savvycal.com/developers/authentication>
- Id: `savvycal`, imported from `0-integrations/catalogue/savvycal`
- Categories: calendar
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.savvycal.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.savvycal` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://savvycal.com/oauth/authorize`; the code is exchanged at `https://savvycal.com/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/savvycal`.
- Scopes asked: none.
- Refresh: a grant with a refresh token is refreshed at `https://savvycal.com/oauth/token`.
- Revoke: RFC 7009 at `https://savvycal.com/oauth2/revoke`, sending the refresh token, else the access token.

### Key

Offered in place of the first sign-in by `signInWith(savvycal, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Personal access token | the person, secret |  |  | For testing and controlling your own SavvyCal account (pt\_secret\_…, from Developer Settings): an app acting for other people connects with the OAuth 2 sign-in. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.links.list(…)`

`GET /v1/links` · [docs](<https://docs.savvycal.com/developers/v1/api/list-scheduling-links>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `state` | query | a string, one of `active`, `pending`, `disabled`, `archived` | no | Active, pending and disabled links when left out. |
| `limit` | query | an integer | no | 20 by default, at most 100. |

Yields each record: an object with `id` (a string), `name` (a string), `slug` (a string), `state` (a string), `default_duration` (an integer), `private_name?` (a string), `description?` (a string).

Paged (`cursor`), read with `for await`.

### `api.events.list(…)`

`GET /v1/events` · [docs](<https://docs.savvycal.com/developers/v1/api/list-events>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `link` | query | a string | no | A link ID, or any (the default). |
| `period` | query | a string, one of `past`, `upcoming`, `fixed`, `all` | no | upcoming by default; fixed filters by time only with both from and until. |
| `from` | query | a string | no | YYYY-MM-DD, the first day, with period fixed. |
| `until` | query | a string | no | YYYY-MM-DD, the last day, with period fixed. |
| `time_zone` | query | a string | no | An IANA zone for from and until; your own by default. |
| `state` | query | a string, one of `all`, `any`, `confirmed`, `canceled`, `awaiting_reschedule`, `awaiting_checkout`, `checkout_expired`, `awaiting_approval`, `declined`, `tentative` | no |  |
| `limit` | query | an integer | no | 20 by default, at most 100. |

Yields each record: an object with `id` (a string), `summary` (a string), `state` (a string), `start_at` (a string), `end_at` (a string), `url` (a string), `created_at` (a string), `link?` (an object with `id?` (a string)).

Paged (`cursor`), read with `for await`.

### `api.events.get(…)`

`GET /v1/events/{event_id}` · [docs](<https://docs.savvycal.com/developers/v1/api/get-event>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `event_id` | path | a string | yes | The event's ID or UUID. |

Returns an object with `id` (a string), `summary` (a string), `state` (a string), `start_at` (a string), `end_at` (a string), `url` (a string), `created_at` (a string), `link?` (an object with `id?` (a string)), or `null` when it is not found.

### `api.events.create(…)`

`POST /v1/links/{link_id}/events` · [docs](<https://docs.savvycal.com/developers/v1/api/create-event>)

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
