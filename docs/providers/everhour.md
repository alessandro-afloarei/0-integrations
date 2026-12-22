# Everhour

Generated from [`src/catalogue/everhour.ts`](../../src/catalogue/everhour.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.everhour.com/oauth-reference.md>
- Import: `import { everhour } from '0-integrations/catalogue/everhour'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.everhour.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.everhour` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://api.everhour.com/oauth/authorize`; the code is exchanged at `https://api.everhour.com/oauth/token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “It acts as you, bound by your Everhour role, and can read what you can there, members' hourly costs (with the costs permission) and projects' billing rates included.”

- Redirect URI: `<baseUrl>/callback/everhour`.
- Scopes: none.
- Refresh: `https://api.everhour.com/oauth/token`.
- Revoke: none declared.

### Key

Use `signInWith(everhour, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call in the `x-api-key` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | For your own Everhour account: the API key at the bottom of your profile page. An app that acts for other people connects with the OAuth sign-in. The key acts as you, with your role. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.users.list(…)`

`GET /team/users` · [docs](<https://developers.everhour.com/api-reference/users/get-all-users>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | `string` | no | A name or an email. |
| `limit` | query | `integer` | no | Items per page. |

Returns `{ id: number; name: string; email: string; role: string; status: string; type: string; createdAt: string }[]`.

### `api.projects.list(…)`

`GET /projects` · [docs](<https://developers.everhour.com/api-reference/projects/get-all-projects>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | `string` | no | A name. |
| `limit` | query | `integer` | no | Items per page. |

Yields `{ id: string; name: string; client?: number; type?: string; workspaceName?: string }`.

Paged (`page`), read with `for await`.

### `api.clients.list(…)`

`GET /clients` · [docs](<https://developers.everhour.com/api-reference/clients/get-all-clients>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | `string` | no | A name. |

Returns `{ id: number; name: string }[]`.

### `api.timeRecords.list(…)`

`GET /team/time` · [docs](<https://developers.everhour.com/api-reference/time-records/get-all-time-records>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `from` | query | `string` | no | The first date; only the current day when from and to are left out. |
| `to` | query | `string` | no | The last date. |
| `limit` | query | `integer` | no | Items per page, at most 50000. |

Yields `{ id: number; time: number; user: number; date: string; task?: { id: string; name: string }; comment?: string; isLocked?: boolean; createdAt?: string }`.

Paged (`page`), read with `for await`.

### `api.assignments.list(…)`

`GET /resource-planner/assignments` · [docs](<https://developers.everhour.com/api-reference/schedule/get-all-assignments>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `type` | query | `string` (`time-off`, `assignment`) | no | time-off lists time off. |
| `from` | query | `string` | no |  |
| `to` | query | `string` | no |  |
| `project` | query | `string` | no | A project id. |

Returns `{ id: number; user?: number; project?: string; type?: string; startDate?: string; endDate?: string; time?: number; days?: number }[]`.

### `api.timeOffTypes.list(…)`

`GET /resource-planner/time-off-types` · [docs](<https://developers.everhour.com/api-reference/time-off/get-time-off-types>)

Returns `{ id: number; name?: string; color?: string }[]`.
