# Couchdrop

Generated from [`src/catalogue/couchdrop.ts`](../../src/catalogue/couchdrop.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `couchdrop`, imported from `0-integrations/catalogue/couchdrop`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.couchdrop.io/domains-and-accounts/master
- Base URL: `https://api.couchdrop.io`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API token | the person, secret |  |  | A token from the API Tokens page, made for a Couchdrop user with read-only permission on only the folder the app needs. A token has its user's permissions: a wider user's can also change files or reach other folders, and an administrator's can manage the whole account. |

```ts
import { couchdrop } from '0-integrations/catalogue/couchdrop';

// In integrations({ ... }):
entries: [couchdrop],

// The person's form posts { secret: { apiToken } } to https://app.example.com/api/integrations/connect/couchdrop.
const api = await app.open(couchdrop, connectionId, owner);
const answer = await api?.items.list();
```

## Operations

A key ending in `?` may be missing or null.

### `items.list`

`POST /file/ls` on the `fileio` base · [docs](https://developers.couchdrop.io/filesystem-operations/managing-files)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `path` | body | a string | no | The folder path. |

Returns an object with `ls` (a list, each an object with `filename` (a string), `modtime?` (an integer), `is_dir?` (a boolean)).

### `items.get`

`POST /file/lstat` on the `fileio` base · [docs](https://developers.couchdrop.io/filesystem-operations/managing-files)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `path` | body | a string | no | The file's or folder's path. |

Returns an object with `lstat` (an object with `filename` (a string), `modtime?` (an integer), `is_dir?` (a boolean)).

### `items.download`

`POST /file/download` on the `fileio` base · [docs](https://developers.couchdrop.io/filesystem-operations/downloading-a-file)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `path` | body | a string | no | The file's full path. |

Returns the file's bytes.
