# Daily

Generated from [`src/catalogue/daily.ts`](../../src/catalogue/daily.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.daily.co/docs/rest-api/authentication>
- Id: `daily`, imported from `0-integrations/catalogue/daily`
- Categories: meetings
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.daily.co/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | In the Developers section of the Daily dashboard, where only Admins see it. Each key belongs to one Daily domain. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.rooms.list(…)`

`GET /rooms` · [docs](<https://docs.daily.co/reference/rest-api/rooms/list-rooms>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 100 by default and at most. |

Yields each record: an object with `id` (a string), `name?` (a string), `privacy?` (a string), `url?` (a string), `api_created?` (a boolean), `created_at?` (a string), `config?` (any JSON value).

Paged (`last`), read with `for await`.

### `api.rooms.get(…)`

`GET /rooms/{room_name}` · [docs](<https://docs.daily.co/reference/rest-api/rooms/get-room>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `room_name` | path | a string | yes |  |

Returns an object with `id` (a string), `name?` (a string), `privacy?` (a string), `url?` (a string), `api_created?` (a boolean), `created_at?` (a string), `config?` (any JSON value), or `null` when it is not found.

### `api.recordings.list(…)`

`GET /recordings` · [docs](<https://docs.daily.co/reference/rest-api/recordings/list-recordings>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `room_name` | query | a string | no |  |
| `limit` | query | an integer | no | 100 by default and at most. |

Yields each record: an object with `id` (a string), `room_name?` (a string), `mtgSessionId?` (a string), `start_ts?` (an integer), `status?` (a string), `duration?` (an integer), `max_participants?` (an integer).

Paged (`last`), read with `for await`.

### `api.rooms.create(…)`

`POST /rooms` · [docs](<https://docs.daily.co/reference/rest-api/rooms/create-room>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | a string | no |  |
| `privacy` | body | a string | no | public by default. |
| `properties` | body | any JSON value | no | The room's configuration properties. |

Returns an object with `id` (a string), `name?` (a string), `privacy?` (a string), `url?` (a string), `api_created?` (a boolean), `created_at?` (a string), `config?` (any JSON value).

### `api.rooms.update(…)`

`POST /rooms/{room_name}` · [docs](<https://docs.daily.co/reference/rest-api/rooms/update-room>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `room_name` | path | a string | yes |  |
| `privacy` | body | a string | no | public by default. |
| `properties` | body | any JSON value | no | The room's configuration properties. |

Returns an object with `id` (a string), `name?` (a string), `privacy?` (a string), `url?` (a string), `api_created?` (a boolean), `created_at?` (a string), `config?` (any JSON value).
