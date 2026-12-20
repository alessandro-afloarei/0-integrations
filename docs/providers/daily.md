# Daily

Generated from [`src/catalogue/daily.ts`](../../src/catalogue/daily.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.daily.co/docs/rest-api/authentication>
- Import: `import { daily } from '0-integrations/catalogue/daily'`
- Categories: meetings
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.daily.co/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | In the Developers section of the Daily dashboard, where only Admins see it. Each key belongs to one Daily domain. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.rooms.list(…)`

`GET /rooms` · [docs](<https://docs.daily.co/reference/rest-api/rooms/list-rooms>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 100 by default and at most. |

Yields `{ id: string; name?: string; privacy?: string; url?: string; api_created?: boolean; created_at?: string; config?: unknown }`.

Paged (`last`), read with `for await`.

### `api.rooms.get(…)`

`GET /rooms/{room_name}` · [docs](<https://docs.daily.co/reference/rest-api/rooms/get-room>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `room_name` | path | `string` | yes |

Returns `{ id: string; name?: string; privacy?: string; url?: string; api_created?: boolean; created_at?: string; config?: unknown }` (or `null` on 404).

### `api.recordings.list(…)`

`GET /recordings` · [docs](<https://docs.daily.co/reference/rest-api/recordings/list-recordings>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `room_name` | query | `string` | no |  |
| `limit` | query | `integer` | no | 100 by default and at most. |

Yields `{ id: string; room_name?: string; mtgSessionId?: string; start_ts?: integer; status?: string; duration?: integer; max_participants?: integer }`.

Paged (`last`), read with `for await`.

### `api.rooms.create(…)`

`POST /rooms` · [docs](<https://docs.daily.co/reference/rest-api/rooms/create-room>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | `string` | no |  |
| `privacy` | body | `string` | no | public by default. |
| `properties` | body | `unknown` | no | The room's configuration properties. |

Returns `{ id: string; name?: string; privacy?: string; url?: string; api_created?: boolean; created_at?: string; config?: unknown }`.

### `api.rooms.update(…)`

`POST /rooms/{room_name}` · [docs](<https://docs.daily.co/reference/rest-api/rooms/update-room>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `room_name` | path | `string` | yes |  |
| `privacy` | body | `string` | no | public by default. |
| `properties` | body | `unknown` | no | The room's configuration properties. |

Returns `{ id: string; name?: string; privacy?: string; url?: string; api_created?: boolean; created_at?: string; config?: unknown }`.
