# Files.com

Generated from [`src/catalogue/filescom.ts`](../../src/catalogue/filescom.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.files.com/rest/overview/authentication/>
- Import: `import { filescom } from '0-integrations/catalogue/filescom'`
- Categories: storage
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{subdomain}.files.com/api/rest/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### Key

The user enters a key, sent on every call in the `x-filesapi-key` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `subdomain` | Site subdomain | the user | The first part of your site address: \<subdomain\>.files.com. |
| `apiKey` | API key | the user, secret | A Files Only key, restricted to one folder where the app needs no more. A site-wide Full Access key acts as a Site Administrator. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.files.get(…)`

`GET /file_actions/metadata/{path}` · [docs](<https://developers.files.com/rest/files/files/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `path` | path, `/`-joined segments | `string` | yes | The path, its folders split by `/`, with no `/` at either end. |

Returns `{ path: string; display_name?: string; type?: string; size?: integer; mtime?: string; created_at?: string; sha256?: string; mime_type?: string }`.

### `api.folders.create(…)`

`POST /folders/{path}` · [docs](<https://developers.files.com/rest/files/files/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `path` | path, `/`-joined segments | `string` | yes | The path, its folders split by `/`, with no `/` at either end. |
| `mkdir_parents` | body | `boolean` | no | Whether missing parent folders are created. |
| `provided_mtime` | body | `string` | no | The modification time to keep, as ISO 8601. |

Returns `{ path: string; display_name?: string; type?: string; size?: integer; mtime?: string; created_at?: string; sha256?: string; mime_type?: string }`.

### `api.files.download(…)`

`GET /file_contents/{path}` · [docs](<https://developers.files.com/rest/files/files/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `path` | path, `/`-joined segments | `string` | yes | The path, its folders split by `/`, with no `/` at either end. |

Returns unread `Response`.
