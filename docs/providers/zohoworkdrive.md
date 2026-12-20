# Zoho WorkDrive

Generated from [`src/catalogue/zohoworkdrive.ts`](../../src/catalogue/zohoworkdrive.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://www.zoho.com/workdrive/developer/docs/api/v1/oauth-authentication-overview.html>
- Import: `import { zohoworkdrive } from '0-integrations/catalogue/zohoworkdrive'`
- Categories: storage
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiDomain}/workdrive/api/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.zohoworkdrive` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://accounts.zoho.com/oauth/v2/auth`; the code is exchanged at `https://{accountsHost}/oauth/v2/token`; the access token is sent in the `authorization` header as `Zoho-oauthtoken {token}`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accountsHost` | Data centre | the user | `accounts.zoho.com` | `accounts.zoho.com`, `accounts.zoho.eu`, `accounts.zoho.in`, `accounts.zoho.com.au`, `accounts.zoho.jp`, `accounts.zohocloud.ca`, `accounts.zoho.sa` | The Zoho Accounts host of your data centre, by the domain you reach WorkDrive on: United States (zoho.com) accounts.zoho.com, Europe (zoho.eu) accounts.zoho.eu, India (zoho.in) accounts.zoho.in, Australia (zoho.com.au) accounts.zoho.com.au, Japan (zoho.jp) accounts.zoho.jp, Canada (zohocloud.ca) accounts.zohocloud.ca, Saudi Arabia (zoho.sa) accounts.zoho.sa. |

- `{apiDomain}`: kept at sign-in from the token answer's `api_domain`.

Before consenting, the user reads: “It reaches every team folder and file you can see in Zoho WorkDrive: each file's content, versions and comments, who it is shared with, its external share links and who viewed or downloaded it, and it can ask Zia about a file's content. It could also upload files and new versions of them, copy files and folders, zip and unzip them into new files, create link files and Zoho documents, convert files to Zoho formats, and generate AI summaries of files.”

- Redirect URI: `<baseUrl>/callback/zohoworkdrive`.
- Scopes: `WorkDrive.users.READ`, `WorkDrive.teamfolders.READ`, `WorkDrive.files.READ`, `WorkDrive.files.CREATE`.
- Refresh: `https://{accountsHost}/oauth/v2/token`.
- Revoke: none declared.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.teamFolders.list(…)`

`GET /teams/{team_id}/teamfolders` · [docs](<https://www.zoho.com/workdrive/developer/docs/api/v1/get-team-folders-in-a-team.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `team_id` | path | `string` | yes | The team's id. |
| `page[limit]` | query | `string` | no | Items per page: 50 by default and at most. |

Yields `{ id: string; attributes?: { name?: string; description?: string; parent_id?: string; is_public_within_team?: boolean; created_time_in_milliseconds?: integer; storage_info?: { size_in_bytes?: integer; files_count?: integer } } }`.

Paged (`offset`), read with `for await`.

### `api.files.list(…)`

`GET /files/{folder_id}/files` · [docs](<https://www.zoho.com/workdrive/developer/docs/api/v1/list-files-folders-inside-a-folder.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `folder_id` | path | `string` | yes | The folder's id: a folder's `id`, or a file's `parent_id`. |
| `page[limit]` | query | `string` | no | Items per page: 50 by default and at most. |

Yields `{ id: string; attributes?: { name?: string; type?: string; parent_id?: string; is_folder?: boolean; created_time_in_millisecond?: integer; modified_time_in_millisecond?: integer; storage_info?: { size_in_bytes?: integer } } }`; empty 204 ends the walk.

Paged (`offset`), read with `for await`.

### `api.files.get(…)`

`GET /files/{resource_id}` · [docs](<https://www.zoho.com/workdrive/developer/docs/api/v1/get-file-folder-info.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `resource_id` | path | `string` | yes | The file's or folder's id. |

Returns `{ data: { id: string; attributes?: { name?: string; type?: string; parent_id?: string; is_folder?: boolean; created_time_in_millisecond?: integer; modified_time_in_millisecond?: integer; storage_info?: { size_in_bytes?: integer } } } }`.

### `api.versions.list(…)`

`GET /files/{resource_id}/versions` · [docs](<https://www.zoho.com/workdrive/developer/docs/api/v1/get-file-versions.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `resource_id` | path | `string` | yes | The file's or folder's id. |

Returns `{ data: { id: string; attributes?: { version_number?: integer; file_size?: integer; notes?: string; created_by?: string; created_time_in_milliseconds?: integer; resource_id?: string } }[] }`.

### `api.folders.create(…)`

`POST /files` · [docs](<https://www.zoho.com/workdrive/developer/docs/api/v1/create-folder.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `data` | body | `{ type: "files"; attributes: { name: string; parent_id: string } }` | yes | The new folder: its `name` (at most 200 characters) and `parent_id`, a folder or team folder id. |

Returns `{ data?: { id: string; attributes?: { name?: string; type?: string; parent_id?: string; is_folder?: boolean; created_time_in_millisecond?: integer; modified_time_in_millisecond?: integer; storage_info?: { size_in_bytes?: integer } } } }`.
