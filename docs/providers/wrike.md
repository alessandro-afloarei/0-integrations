# Wrike

Generated from [`src/catalogue/wrike.ts`](../../src/catalogue/wrike.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.wrike.com/docs/oauth-20-authorization>
- Id: `wrike`, imported from `0-integrations/catalogue/wrike`
- Categories: tasks
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}/api/v4`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.wrike` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://login.wrike.com/oauth2/authorize/v4`; the code is exchanged at `https://login.wrike.com/oauth2/token`; the access token is sent on every call as a Bearer token in `authorization`.

- `{host}`: kept at sign-in from the token answer's `host`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/wrike`.
- Scopes asked: `wsReadWrite`.
- Refresh: a grant with a refresh token is refreshed at `https://{host}/oauth2/token`.
- Revoke: none declared.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.tasks.list(…)`

`GET /folders/{folderId}/tasks` · [docs](<https://developers.wrike.com/reference/getfolderssingletasks>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `folderId` | path | a string | yes |  |
| `pageSize` | query | a number | yes |  |

Yields each record: an object with `id` (a string), `title?` (a string), `status?` (a string), `importance?` (a string), `permalink?` (a string), `createdDate?` (a string), `updatedDate?` (a string).

Paged (`cursor`), read with `for await`.

### `api.tasks.get(…)`

`GET /tasks/{taskIds}` · [docs](<https://developers.wrike.com/reference/gettasksmulti>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `taskIds` | path | a string | yes |  |

Returns an object with `data` (a list, each an object with `id` (a string), `title?` (a string), `status?` (a string), `importance?` (a string), `permalink?` (a string), `createdDate?` (a string), `updatedDate?` (a string)), or `null` when it is not found.

### `api.tasks.create(…)`

`POST /folders/{folderId}/tasks` · [docs](<https://developers.wrike.com/reference/postfolderssingletasks>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `folderId` | path | a string | yes |  |
| `title` | query | a string | yes |  |
| `description` | query | a string | no |  |
| `status` | query | a string, one of `Active`, `Deferred`, `Completed`, `Cancelled` | no |  |
| `importance` | query | a string, one of `High`, `Low`, `Normal` | no |  |

Returns an object with `data` (a list, each an object with `id` (a string), `title?` (a string), `status?` (a string), `importance?` (a string), `permalink?` (a string), `createdDate?` (a string), `updatedDate?` (a string)).

### `api.tasks.update(…)`

`PUT /tasks/{taskId}` · [docs](<https://developers.wrike.com/reference/puttaskssingle>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `taskId` | path | a string | yes |  |
| `title` | query | a string | no |  |
| `description` | query | a string | no |  |
| `status` | query | a string, one of `Active`, `Deferred`, `Completed`, `Cancelled` | no |  |
| `importance` | query | a string, one of `High`, `Low`, `Normal` | no |  |

Returns an object with `data` (a list, each an object with `id` (a string), `title?` (a string), `status?` (a string), `importance?` (a string), `permalink?` (a string), `createdDate?` (a string), `updatedDate?` (a string)).

### `api.folders.list(…)`

`GET /folders` · [docs](<https://developers.wrike.com/reference/getfoldersempty>)

Returns an object with `data` (a list, each an object with `id` (a string), `title?` (a string), `childIds?` (a list, each a string)).
