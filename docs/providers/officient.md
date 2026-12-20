# Exact Officient

Generated from [`src/catalogue/officient.ts`](../../src/catalogue/officient.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://apidocs.officient.io/docs/getting-started>
- Import: `import { officient } from '0-integrations/catalogue/officient'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.officient.io/1.0`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.officient` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://app.officient.io/authorize`; the code is exchanged at `https://api.officient.io/1.0/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/officient`.
- Scopes: none.
- Refresh: `https://api.officient.io/1.0/token`.
- Revoke: none declared.

### Key

Use `signInWith(officient, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accessToken` | Access token | the user, secret | For your own account: a temporary access token an admin generates for a client app on the developer page. An app for other accounts uses the OAuth 2 sign-in. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.people.list(…)`

`GET /people/list` · [docs](<https://apidocs.officient.io/reference/list-people>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `include_archived` | query | `integer` | no | 1 includes archived people; 0 by default. |

Yields `{ id: integer; name?: string; email?: string; role_name?: string; archived?: integer }`.

Paged (`page`), read with `for await`.

### `api.teams.list(…)`

`GET /teams/list` · [docs](<https://apidocs.officient.io/reference/list-teams>)

Returns `{ data: { id: integer; name?: string }[] }`.

### `api.calendarRequests.list(…)`

`GET /calendar/requests/list` · [docs](<https://apidocs.officient.io/reference/list-days-off-requests>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | `string` (`all`, `pending`, `closed`) | no | `all` by default. |

Yields `{ id: integer; status?: string }`.

Paged (`page`), read with `for await`.

### `api.calendarRequests.get(…)`

`GET /calendar/requests/{request_id}/detail` · [docs](<https://apidocs.officient.io/reference/calendar-request-detail>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `request_id` | path | `integer` | yes |

Returns `{ data: { id: integer; status?: string; events?: { id?: integer; date?: string; outcome?: string }[] } }`.

### `api.eventTypes.list(…)`

`GET /calendar/events/types/{year}` · [docs](<https://apidocs.officient.io/reference/event-types>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `year` | path | `integer` | yes | The year the types are returned for. |

Returns `{ data: { id: integer; name?: string; alias?: string; active?: integer; interpretation?: string }[] }`.
