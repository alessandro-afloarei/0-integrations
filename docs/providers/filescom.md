# Files.com

Generated from [`src/catalogue/filescom.ts`](../../src/catalogue/filescom.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `filescom`, imported from `0-integrations/catalogue/filescom`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.files.com/rest/overview/authentication/
- Base URL: `https://{subdomain}.files.com/api/rest/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `subdomain` | Site subdomain | the person |  |  | The first part of your site address: <subdomain>.files.com. |
| `apiKey` | API key | the person, secret |  |  | A Files Only key, restricted to one folder where the app needs no more. A site-wide Full Access key acts as a Site Administrator. |

```ts
import { filescom } from '0-integrations/catalogue/filescom';

// In integrations({ ... }):
entries: [filescom],

// The person's form posts { secret: { apiKey }, values: { subdomain } } to https://app.example.com/api/integrations/connect/filescom.
const api = await app.open(filescom, connectionId, owner);
const answer = await api?.files.get({ path: … });
```

## Operations

A key ending in `?` may be missing or null.

### `files.get`

`GET /file_actions/metadata/{path}` · [docs](https://developers.files.com/rest/files/files/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `path` | path | a string | yes | The path, its folders split by `/`, with no `/` at either end. |

Returns an object with `path` (a string), `display_name?` (a string), `type?` (a string), `size?` (an integer), `mtime?` (a string), `created_at?` (a string), `sha256?` (a string), `mime_type?` (a string).

### `folders.create`

`POST /folders/{path}` · [docs](https://developers.files.com/rest/files/files/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `path` | path | a string | yes | The path, its folders split by `/`, with no `/` at either end. |
| `mkdir_parents` | body | a boolean | no | Whether missing parent folders are created. |
| `provided_mtime` | body | a string | no | The modification time to keep, as ISO 8601. |

Returns an object with `path` (a string), `display_name?` (a string), `type?` (a string), `size?` (an integer), `mtime?` (a string), `created_at?` (a string), `sha256?` (a string), `mime_type?` (a string).

### `files.download`

`GET /file_contents/{path}` · [docs](https://developers.files.com/rest/files/files/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `path` | path | a string | yes | The path, its folders split by `/`, with no `/` at either end. |

Returns the file's bytes.
