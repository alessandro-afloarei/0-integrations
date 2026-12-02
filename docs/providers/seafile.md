# Seafile

Generated from [`src/catalogue/seafile.ts`](../../src/catalogue/seafile.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://seafile-api.readme.io/reference/authentication>
- Id: `seafile`, imported from `0-integrations/catalogue/seafile`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{server}`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Token

What the person enters is posted to `https://{server}/api2/auth-token/` for a short-lived token, sent on every call as a Bearer token in `authorization` and asked for again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `server` | Seafile server | the person |  |  | The host name of your own Seafile server, version 11.0 or later, such as seafile.example.com, without https://. If it is available on a non-standard port, add the port it answers HTTPS on (seafile.example.com:8443). The server must answer on HTTPS with a publicly trusted certificate: Seahub on 8000 or the file server on 8082 reached directly (plain HTTP, with no proxy in front), any other server on plain HTTP, or one with a self-signed certificate cannot connect. Not for a SeafilePlus Cloud account, or an account with two-factor authentication. |
| `username` | Email | the person |  |  |  |
| `password` | Password | the person, secret |  |  | With it the app acts as your account in every library your account reaches, and can read your files' contents. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.libraries.list(…)`

`GET /api2/repos/` · [docs](<https://seafile-api.readme.io/reference/get_api2-repos>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `type` | query | a string, one of `mine`, `shared`, `group`, `org` | no | Without it, every library the account can reach. |
| `nameContains` | query | a string | no | Part of the library name. |

Returns a list, each an object with `id` (a string), `name?` (a string), `type?` (a string), `owner?` (a string), `size?` (an integer), `mtime?` (a number), `encrypted?` (a boolean), `permission?` (a string).

### `api.items.list(…)`

`GET /api2/repos/{repo_id}/dir/` · [docs](<https://seafile-api.readme.io/reference/get_api2-repos-repo-id-dir>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `repo_id` | path | a string | yes | The library's id. |
| `p` | query | a string | no | The folder path, such as /docs. |
| `t` | query | a string, one of `f`, `d` | no | `f` for files only, `d` for folders only. |
| `recursive` | query | a string, one of `0`, `1` | no | `1` lists every level below the folder. |

Returns a list, each an object with `id` (a string), `name?` (a string), `type?` (a string), `size?` (an integer), `mtime?` (a number), `permission?` (a string).

### `api.items.search(…)`

`GET /api/v2.1/search-file/` · [docs](<https://seafile-api.readme.io/reference/get_api-v2-1-search-file>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `repo_id` | query | a string | yes | The library's id. |
| `q` | query | a string | yes | Part of the file name. |

Returns an object with `data` (a list, each an object with `path` (a string), `size?` (an integer), `mtime?` (a string), `type?` (a string)).

### `api.files.get(…)`

`GET /api2/repos/{repo_id}/file/detail/` · [docs](<https://seafile-api.readme.io/reference/get_api2-repos-repo-id-file-detail>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `repo_id` | path | a string | yes | The library's id. |
| `p` | query | a string | yes | The file's path, such as /docs/a.pdf. |

Returns an object with `id` (a string), `name?` (a string), `type?` (a string), `size?` (an integer), `last_modified?` (a string), `permission?` (a string).

### `api.versions.list(…)`

`GET /api/v2.1/repos/{repo_id}/file/history/` · [docs](<https://seafile-api.readme.io/reference/get_api-v2-1-repos-repo-id-file-history>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `repo_id` | path | a string | yes | The library's id. |
| `path` | query | a string | yes | The file's path. |

Yields each record: an object with `commit_id` (a string), `rev_file_id?` (a string), `path?` (a string), `size?` (an integer), `ctime?` (a string), `creator_email?` (a string), `rev_renamed_old_path?` (a string).

Paged (`cursor`), read with `for await`.

### `api.usage.get(…)`

`GET /api2/account/info/` · [docs](<https://seafile-api.readme.io/reference/get_api2-account-info>)

Returns an object with `space_usage?` (a string).

### `api.files.download(…)`

`GET /api2/repos/{repo_id}/file/` · [docs](<https://seafile-api.readme.io/reference/get_api2-repos-repo-id-file>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `repo_id` | path | a string | yes | The library's id. |
| `p` | query | a string | yes | The file's path, such as /docs/a.pdf. |

Returns the provider's `Response`, body unread.

### `api.versions.download(…)`

`GET /api2/repos/{repo_id}/file/revision/` · [docs](<https://seafile-api.readme.io/reference/get_api2-repos-repo-id-file-revision>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `repo_id` | path | a string | yes | The library's id. |
| `p` | query | a string | yes | The file's path, such as /docs/a.pdf. |
| `commit_id` | query | a string | yes | The commit's id, such as a `commit_id` of `versions.list`. |

Returns the provider's `Response`, body unread.

### `api.folders.create(…)`

`POST /api2/repos/{repo_id}/dir/` · sent as `multipart/form-data` · [docs](<https://seafile-api.readme.io/reference/post_api2-repos-repo-id-dir>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `repo_id` | path | a string | yes | The library's id. |
| `p` | query | a string | yes | The new folder's path, never `/`. |
| `operation` | form | `mkdir` | yes | Creates the folder. |

Returns a string.
