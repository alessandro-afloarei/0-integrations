# Zoho WorkDrive

Generated from [`src/catalogue/zohoworkdrive.ts`](../../src/catalogue/zohoworkdrive.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://www.zoho.com/workdrive/developer/docs/api/v1/oauth-authentication-overview.html>
- Id: `zohoworkdrive`, imported from `0-integrations/catalogue/zohoworkdrive`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiDomain}/workdrive/api/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.zohoworkdrive` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://accounts.zoho.com/oauth/v2/auth`; the code is exchanged at `https://{accountsHost}/oauth/v2/token`; the access token is sent on every call in the `authorization` header as `Zoho-oauthtoken {token}`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accountsHost` | Data centre | the person | `accounts.zoho.com` | `accounts.zoho.com`, `accounts.zoho.eu`, `accounts.zoho.in`, `accounts.zoho.com.au`, `accounts.zoho.jp`, `accounts.zohocloud.ca`, `accounts.zoho.sa` | The Zoho Accounts host of your data centre, by the domain you reach WorkDrive on: United States (zoho.com) accounts.zoho.com, Europe (zoho.eu) accounts.zoho.eu, India (zoho.in) accounts.zoho.in, Australia (zoho.com.au) accounts.zoho.com.au, Japan (zoho.jp) accounts.zoho.jp, Canada (zohocloud.ca) accounts.zohocloud.ca, Saudi Arabia (zoho.sa) accounts.zoho.sa. |

- `{apiDomain}`: kept at sign-in from the token answer's `api_domain`.

Before consenting, the person reads: “It reaches every team folder and file you can see in Zoho WorkDrive: each file's content, versions and comments, who it is shared with, its external share links and who viewed or downloaded it, and it can ask Zia about a file's content. It could also upload files and new versions of them, copy files and folders, zip and unzip them into new files, create link files and Zoho documents, convert files to Zoho formats, and generate AI summaries of files.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/zohoworkdrive`.
- Scopes asked: `WorkDrive.users.READ`, `WorkDrive.teamfolders.READ`, `WorkDrive.files.READ`, `WorkDrive.files.CREATE`.
- Refresh: a grant with a refresh token is refreshed at `https://{accountsHost}/oauth/v2/token`.
- Revoke: none declared.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.teamFolders.list(…)`

`GET /teams/{team_id}/teamfolders` · [docs](<https://www.zoho.com/workdrive/developer/docs/api/v1/get-team-folders-in-a-team.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `team_id` | path | a string | yes | The team's id. |
| `page[limit]` | query | a string | no | Items per page: 50 by default and at most. |

Yields each record: an object with `id` (a string), `attributes?` (an object with `name?` (a string), `description?` (a string), `parent_id?` (a string), `is_public_within_team?` (a boolean), `created_time_in_milliseconds?` (an integer), `storage_info?` (an object with `size_in_bytes?` (an integer), `files_count?` (an integer))).

Paged (`offset`), read with `for await`.

### `api.files.list(…)`

`GET /files/{folder_id}/files` · [docs](<https://www.zoho.com/workdrive/developer/docs/api/v1/list-files-folders-inside-a-folder.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `folder_id` | path | a string | yes | The folder's id: a folder's `id`, or a file's `parent_id`. |
| `page[limit]` | query | a string | no | Items per page: 50 by default and at most. |

Yields each record: an object with `id` (a string), `attributes?` (an object with `name?` (a string), `type?` (a string), `parent_id?` (a string), `is_folder?` (a boolean), `created_time_in_millisecond?` (an integer), `modified_time_in_millisecond?` (an integer), `storage_info?` (an object with `size_in_bytes?` (an integer))); an empty 204 ends the walk with no record.

Paged (`offset`), read with `for await`.

### `api.files.get(…)`

`GET /files/{resource_id}` · [docs](<https://www.zoho.com/workdrive/developer/docs/api/v1/get-file-folder-info.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `resource_id` | path | a string | yes | The file's or folder's id. |

Returns an object with `data` (an object with `id` (a string), `attributes?` (an object with `name?` (a string), `type?` (a string), `parent_id?` (a string), `is_folder?` (a boolean), `created_time_in_millisecond?` (an integer), `modified_time_in_millisecond?` (an integer), `storage_info?` (an object with `size_in_bytes?` (an integer)))).

### `api.versions.list(…)`

`GET /files/{resource_id}/versions` · [docs](<https://www.zoho.com/workdrive/developer/docs/api/v1/get-file-versions.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `resource_id` | path | a string | yes | The file's or folder's id. |

Returns an object with `data` (a list, each an object with `id` (a string), `attributes?` (an object with `version_number?` (an integer), `file_size?` (an integer), `notes?` (a string), `created_by?` (a string), `created_time_in_milliseconds?` (an integer), `resource_id?` (a string))).

### `api.folders.create(…)`

`POST /files` · [docs](<https://www.zoho.com/workdrive/developer/docs/api/v1/create-folder.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `data` | body | an object with `type` (`files`), `attributes` (an object with `name` (a string), `parent_id` (a string)) | yes | The new folder: its `name` (at most 200 characters) and `parent_id`, a folder or team folder id. |

Returns an object with `data?` (an object with `id` (a string), `attributes?` (an object with `name?` (a string), `type?` (a string), `parent_id?` (a string), `is_folder?` (a boolean), `created_time_in_millisecond?` (an integer), `modified_time_in_millisecond?` (an integer), `storage_info?` (an object with `size_in_bytes?` (an integer)))).
