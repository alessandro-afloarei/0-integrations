# Timely

Generated from [`src/catalogue/timely.ts`](../../src/catalogue/timely.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.timely.com/>
- Import: `import { timely } from '0-integrations/catalogue/timely'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.timelyapp.com/1.1/{accountId}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.timely` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://api.timelyapp.com/1.1/oauth/authorize`; the code is exchanged at `https://api.timelyapp.com/1.1/oauth/token`; the access token is sent as a Bearer token in `authorization`.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accountId` | Account ID | the user | The number after app.timelyapp.com/ in your Timely workspace's web address. |

Before consenting, the user reads: “Timely gives an app one permission, which every API call needs: with it the app can do whatever your Timely role allows, such as creating, changing and deleting time entries, projects, teams and users, and reading users' hourly and internal hourly rates.”

- Redirect URI: `<baseUrl>/callback/timely`.
- Scopes: `manage`.
- Refresh: `https://api.timelyapp.com/1.1/oauth/token`.
- Revoke: RFC 7009 at `https://api.timelyapp.com/1.1/oauth/revoke`, sending refresh token, else access token.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.users.list(…)`

`GET /users` · [docs](<https://developer.timely.com/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | How many to return. |

Yields `{ id: integer; name: string; email: string; active: boolean; user_level?: string; created_at: integer; updated_at: integer }`.

Paged (`offset`), read with `for await`.

### `api.projects.list(…)`

`GET /projects` · [docs](<https://developer.timely.com/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | How many to return. |
| `state` | query | `string` (`all`, `active`, `archived`) | no |  |

Yields `{ id: integer; name: string; active: boolean; account_id: integer; billable: boolean; color?: string; created_at: integer; updated_at: integer }`.

Paged (`offset`), read with `for await`.

### `api.clients.list(…)`

`GET /clients` · [docs](<https://developer.timely.com/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | How many to return. |
| `show` | query | `string` (`all`, `active`, `archived`) | no |  |

Yields `{ id: integer; name: string; active: boolean; updated_at: string }`.

Paged (`offset`), read with `for await`.

### `api.hours.list(…)`

`GET /hours` · [docs](<https://developer.timely.com/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `since` | query | `string` | no | From this date, inclusive; with upto. |
| `upto` | query | `string` | no | Up to this date, inclusive; with since. |
| `day` | query | `string` | no | One date; today when left out, ignored beside since and upto. |
| `project_id` | query | `integer` | no |  |
| `user_id` | query | `integer` | no |  |
| `per_page` | query | `integer` | no |  |

Yields `{ id: integer; day: string; note?: string; user: { id: integer; name: string }; project: { id: integer; name: string }; duration: { total_seconds: integer; formatted: string }; billable: boolean; updated_at: integer }`.

Paged (`page`), read with `for await`.

### `api.hours.get(…)`

`GET /hours/{id}` · [docs](<https://developer.timely.com/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `integer` | yes |

Returns `{ id: integer; day: string; note?: string; user: { id: integer; name: string }; project: { id: integer; name: string }; duration: { total_seconds: integer; formatted: string }; billable: boolean; updated_at: integer }`.

### `api.hours.create(…)`

`POST /hours` · [docs](<https://developer.timely.com/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `event` | body | `{ project_id: integer; day: string; hours?: integer; minutes?: integer; seconds?: integer; from?: string; to?: string; note?: string; billable?: boolean; project_join_mode: "log_once" }` | yes | day: YYYY-MM-DD; a duration in hours, minutes and seconds, or from and to (HH:MM). |

Returns `{ id: integer; day: string; note?: string; user: { id: integer; name: string }; project: { id: integer; name: string }; duration: { total_seconds: integer; formatted: string }; billable: boolean; updated_at: integer }`.
