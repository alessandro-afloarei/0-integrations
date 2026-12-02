# Couchdrop

Generated from [`src/catalogue/couchdrop.ts`](../../src/catalogue/couchdrop.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.couchdrop.io/domains-and-accounts/master>
- Id: `couchdrop`, imported from `0-integrations/catalogue/couchdrop`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.couchdrop.io`
- The `fileio` base: `https://fileio.couchdrop.io`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### Key

The person enters a key, sent on every call in the `token` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API token | the person, secret |  |  | A token from the API Tokens page, made for a Couchdrop user with read-only permission on only the folder the app needs. A token has its user's permissions: a wider user's can also change files or reach other folders, and an administrator's can manage the whole account. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.items.list(…)`

`POST /file/ls` on the `fileio` base (`https://fileio.couchdrop.io`) · [docs](<https://developers.couchdrop.io/filesystem-operations/managing-files>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `path` | body | a string | no | The folder path. |

Returns an object with `ls` (a list, each an object with `filename` (a string), `modtime?` (an integer), `is_dir?` (a boolean)).

### `api.items.get(…)`

`POST /file/lstat` on the `fileio` base (`https://fileio.couchdrop.io`) · [docs](<https://developers.couchdrop.io/filesystem-operations/managing-files>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `path` | body | a string | no | The file's or folder's path. |

Returns an object with `lstat` (an object with `filename` (a string), `modtime?` (an integer), `is_dir?` (a boolean)).

### `api.items.download(…)`

`POST /file/download` on the `fileio` base (`https://fileio.couchdrop.io`) · [docs](<https://developers.couchdrop.io/filesystem-operations/downloading-a-file>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `path` | body | a string | no | The file's full path. |

Returns the provider's `Response`, body unread.
