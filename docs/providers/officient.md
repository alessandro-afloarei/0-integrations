# Exact Officient

Generated from [`src/catalogue/officient.ts`](../../src/catalogue/officient.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://apidocs.officient.io/docs/getting-started>
- Id: `officient`, imported from `0-integrations/catalogue/officient`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.officient.io/1.0`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.officient` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://app.officient.io/authorize`; the code is exchanged at `https://api.officient.io/1.0/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/officient`.
- Scopes asked: none.
- Refresh: a grant with a refresh token is refreshed at `https://api.officient.io/1.0/token`.
- Revoke: none declared.

### Key

Offered in place of the first sign-in by `signInWith(officient, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Access token | the person, secret |  |  | For your own account: a temporary access token an admin generates for a client app on the developer page. An app for other accounts uses the OAuth 2 sign-in. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.people.list(…)`

`GET /people/list` · [docs](<https://apidocs.officient.io/reference/list-people>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `include_archived` | query | an integer | no | 1 includes archived people; 0 by default. |

Yields each record: an object with `id` (an integer), `name?` (a string), `email?` (a string), `role_name?` (a string), `archived?` (an integer).

Paged (`page`), read with `for await`.

### `api.teams.list(…)`

`GET /teams/list` · [docs](<https://apidocs.officient.io/reference/list-teams>)

Returns an object with `data` (a list, each an object with `id` (an integer), `name?` (a string)).

### `api.calendarRequests.list(…)`

`GET /calendar/requests/list` · [docs](<https://apidocs.officient.io/reference/list-days-off-requests>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | a string, one of `all`, `pending`, `closed` | no | `all` by default. |

Yields each record: an object with `id` (an integer), `status?` (a string).

Paged (`page`), read with `for await`.

### `api.calendarRequests.get(…)`

`GET /calendar/requests/{request_id}/detail` · [docs](<https://apidocs.officient.io/reference/calendar-request-detail>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `request_id` | path | an integer | yes |  |

Returns an object with `data` (an object with `id` (an integer), `status?` (a string), `events?` (a list, each an object with `id?` (an integer), `date?` (a string), `outcome?` (a string))).

### `api.eventTypes.list(…)`

`GET /calendar/events/types/{year}` · [docs](<https://apidocs.officient.io/reference/event-types>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `year` | path | an integer | yes | The year the types are returned for. |

Returns an object with `data` (a list, each an object with `id` (an integer), `name?` (a string), `alias?` (a string), `active?` (an integer), `interpretation?` (a string)).
