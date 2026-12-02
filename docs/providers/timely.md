# Timely

Generated from [`src/catalogue/timely.ts`](../../src/catalogue/timely.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.timely.com/>
- Id: `timely`, imported from `0-integrations/catalogue/timely`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.timelyapp.com/1.1/{accountId}`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.timely` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://api.timelyapp.com/1.1/oauth/authorize`; the code is exchanged at `https://api.timelyapp.com/1.1/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accountId` | Account ID | the person |  |  | The number after app.timelyapp.com/ in your Timely workspace's web address. |

Before consenting, the person reads: “Timely gives an app one permission, which every API call needs: with it the app can do whatever your Timely role allows, such as creating, changing and deleting time entries, projects, teams and users, and reading users' hourly and internal hourly rates.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/timely`.
- Scopes asked: `manage`.
- Refresh: a grant with a refresh token is refreshed at `https://api.timelyapp.com/1.1/oauth/token`.
- Revoke: RFC 7009 at `https://api.timelyapp.com/1.1/oauth/revoke`, sending the refresh token, else the access token.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.users.list(…)`

`GET /users` · [docs](<https://developer.timely.com/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many to return. |

Yields each record: an object with `id` (an integer), `name` (a string), `email` (a string), `active` (a boolean), `user_level?` (a string), `created_at` (an integer), `updated_at` (an integer).

Paged (`offset`), read with `for await`.

### `api.projects.list(…)`

`GET /projects` · [docs](<https://developer.timely.com/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many to return. |
| `state` | query | a string, one of `all`, `active`, `archived` | no |  |

Yields each record: an object with `id` (an integer), `name` (a string), `active` (a boolean), `account_id` (an integer), `billable` (a boolean), `color?` (a string), `created_at` (an integer), `updated_at` (an integer).

Paged (`offset`), read with `for await`.

### `api.clients.list(…)`

`GET /clients` · [docs](<https://developer.timely.com/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many to return. |
| `show` | query | a string, one of `all`, `active`, `archived` | no |  |

Yields each record: an object with `id` (an integer), `name` (a string), `active` (a boolean), `updated_at` (a string).

Paged (`offset`), read with `for await`.

### `api.hours.list(…)`

`GET /hours` · [docs](<https://developer.timely.com/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `since` | query | a string | no | From this date, inclusive; with upto. |
| `upto` | query | a string | no | Up to this date, inclusive; with since. |
| `day` | query | a string | no | One date; today when left out, ignored beside since and upto. |
| `project_id` | query | an integer | no |  |
| `user_id` | query | an integer | no |  |
| `per_page` | query | an integer | no |  |

Yields each record: an object with `id` (an integer), `day` (a string), `note?` (a string), `user` (an object with `id` (an integer), `name` (a string)), `project` (an object with `id` (an integer), `name` (a string)), `duration` (an object with `total_seconds` (an integer), `formatted` (a string)), `billable` (a boolean), `updated_at` (an integer).

Paged (`page`), read with `for await`.

### `api.hours.get(…)`

`GET /hours/{id}` · [docs](<https://developer.timely.com/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `day` (a string), `note?` (a string), `user` (an object with `id` (an integer), `name` (a string)), `project` (an object with `id` (an integer), `name` (a string)), `duration` (an object with `total_seconds` (an integer), `formatted` (a string)), `billable` (a boolean), `updated_at` (an integer).

### `api.hours.create(…)`

`POST /hours` · [docs](<https://developer.timely.com/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `event` | body | an object with `project_id` (an integer), `day` (a string), `hours?` (an integer), `minutes?` (an integer), `seconds?` (an integer), `from?` (a string), `to?` (a string), `note?` (a string), `billable?` (a boolean), `project_join_mode` (`log_once`) | yes | day: YYYY-MM-DD; a duration in hours, minutes and seconds, or from and to (HH:MM). |

Returns an object with `id` (an integer), `day` (a string), `note?` (a string), `user` (an object with `id` (an integer), `name` (a string)), `project` (an object with `id` (an integer), `name` (a string)), `duration` (an object with `total_seconds` (an integer), `formatted` (a string)), `billable` (a boolean), `updated_at` (an integer).
