# Wrike

Generated from [`src/catalogue/wrike.ts`](../../src/catalogue/wrike.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `wrike`, imported from `0-integrations/catalogue/wrike`
- Categories: tasks
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.wrike.com/docs/oauth-20-authorization
- Base URL: `https://{host}/api/v4`

## Sign-in

### OAuth 2

The person consents at `https://login.wrike.com/oauth2/authorize/v4`; the code is exchanged at `https://login.wrike.com/oauth2/token`.

- Scopes asked: `wsReadWrite`.
- Refresh: a grant with a refresh token is refreshed at `https://{host}/oauth2/token`.
- Revoke: none declared.

```ts
import { wrike } from '0-integrations/catalogue/wrike';

// In integrations({ ... }):
entries: [wrike],
oauth: { wrike: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/wrike; the person starts with a form posted to https://app.example.com/api/integrations/connect/wrike.
const api = await app.open(wrike, connectionId, owner);
const answer = await api?.tasks.list({ folderId: …, pageSize: … });
```

## Operations

A key ending in `?` may be missing or null.

### `tasks.list`

`GET /folders/{folderId}/tasks` · [docs](https://developers.wrike.com/reference/getfolderssingletasks)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `folderId` | path | a string | yes |  |
| `pageSize` | query | a number | yes |  |

Returns an object with `data` (a list, each an object with `id` (a string), `title?` (a string), `status?` (a string), `importance?` (a string), `permalink?` (a string), `createdDate?` (a string), `updatedDate?` (a string)).

Paged (`cursor`): a walk reads the records at `data`.

### `tasks.get`

`GET /tasks/{taskIds}` · [docs](https://developers.wrike.com/reference/gettasksmulti)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `taskIds` | path | a string | yes |  |

Returns an object with `data` (a list, each an object with `id` (a string), `title?` (a string), `status?` (a string), `importance?` (a string), `permalink?` (a string), `createdDate?` (a string), `updatedDate?` (a string)), or null when it is not found.

### `tasks.create`

`POST /folders/{folderId}/tasks` · [docs](https://developers.wrike.com/reference/postfolderssingletasks)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `folderId` | path | a string | yes |  |
| `title` | query | a string | yes |  |
| `description` | query | a string | no |  |
| `status` | query | a string, one of `Active`, `Deferred`, `Completed`, `Cancelled` | no |  |
| `importance` | query | a string, one of `High`, `Low`, `Normal` | no |  |

Returns an object with `data` (a list, each an object with `id` (a string), `title?` (a string), `status?` (a string), `importance?` (a string), `permalink?` (a string), `createdDate?` (a string), `updatedDate?` (a string)).

### `tasks.update`

`PUT /tasks/{taskId}` · [docs](https://developers.wrike.com/reference/puttaskssingle)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `taskId` | path | a string | yes |  |
| `title` | query | a string | no |  |
| `description` | query | a string | no |  |
| `status` | query | a string, one of `Active`, `Deferred`, `Completed`, `Cancelled` | no |  |
| `importance` | query | a string, one of `High`, `Low`, `Normal` | no |  |

Returns an object with `data` (a list, each an object with `id` (a string), `title?` (a string), `status?` (a string), `importance?` (a string), `permalink?` (a string), `createdDate?` (a string), `updatedDate?` (a string)).

### `folders.list`

`GET /folders` · [docs](https://developers.wrike.com/reference/getfoldersempty)

Returns an object with `data` (a list, each an object with `id` (a string), `title?` (a string), `childIds?` (a list, each a string)).
