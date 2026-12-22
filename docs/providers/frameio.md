# Frame.io

Generated from [`src/catalogue/frameio.ts`](../../src/catalogue/frameio.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.frame.io/platform/v4/docs/guides/authentication/overview>
- Import: `import { frameio } from '0-integrations/catalogue/frameio'`
- Categories: storage
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.frame.io/v4`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.frameio` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://ims-na1.adobelogin.com/ims/authorize/v2`; the code is exchanged at `https://ims-na1.adobelogin.com/ims/token/v3`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “Only an account administered in the Adobe Admin Console, or a Frame.io account switched to Adobe authentication, can connect. It acts as you, with everything your Frame.io roles and permissions allow, deleting and sharing included. Downloading a file also needs your permission to download it.”

- Redirect URI: `<baseUrl>/callback/frameio`.
- Scopes: `openid`, `email`, `profile`, `offline_access`, `additional_info.roles`.
- Refresh: `https://ims-na1.adobelogin.com/ims/token/v3`.
- Revoke: RFC 7009 at `https://ims-na1.adobelogin.com/ims/revoke`, sending refresh token, else access token.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.accounts.list(…)`

`GET /accounts` · [docs](<https://developer.frame.io/platform/v4/api-reference/accounts/index>)

Yields `{ id: string; display_name?: string; storage_usage?: integer; created_at?: string; updated_at?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.projects.list(…)`

`GET /accounts/{account_id}/projects` · [docs](<https://developer.frame.io/platform/v4/api-reference/projects/account-projects-index>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `account_id` | path | `string` | yes |

Yields `{ id: string; name?: string; root_folder_id?: string; workspace_id?: string; status?: string; storage?: integer; created_at?: string; updated_at?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.folders.list(…)`

`GET /accounts/{account_id}/folders/{folder_id}/folders` · [docs](<https://developer.frame.io/platform/v4/api-reference/folders/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_id` | path | `string` | yes |  |
| `folder_id` | path | `string` | yes | A folder, or a project's `root_folder_id`. |

Yields `{ id: string; name?: string; type?: string; parent_id?: string; project_id?: string; restricted?: boolean; created_at?: string; updated_at?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.folders.create(…)`

`POST /accounts/{account_id}/folders/{folder_id}/folders` · [docs](<https://developer.frame.io/platform/v4/api-reference/folders/create>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_id` | path | `string` | yes |  |
| `folder_id` | path | `string` | yes | A folder, or a project's `root_folder_id`. |
| `data` | body | `{ name?: string }` | yes |  |

Returns `{ data: { id: string; name?: string; type?: string; parent_id?: string; project_id?: string; restricted?: boolean; created_at?: string; updated_at?: string } }`.

### `api.files.list(…)`

`GET /accounts/{account_id}/folders/{folder_id}/files` · [docs](<https://developer.frame.io/platform/v4/api-reference/files/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_id` | path | `string` | yes |  |
| `folder_id` | path | `string` | yes | A folder, or a project's `root_folder_id`. |

Yields `{ id: string; name?: string; type?: string; file_size?: integer; media_type?: string; status?: string; parent_id?: string; updated_at?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.files.get(…)`

`GET /accounts/{account_id}/files/{file_id}` · [docs](<https://developer.frame.io/platform/v4/api-reference/files/show>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `account_id` | path | `string` | yes |
| `file_id` | path | `string` | yes |

Returns `{ data: { id: string; name?: string; type?: string; file_size?: integer; media_type?: string; status?: string; parent_id?: string; updated_at?: string } }`.

### `api.files.download(…)`

`GET /accounts/{account_id}/files/{file_id}` · [docs](<https://developer.frame.io/platform/v4/api-reference/files/show>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_id` | path | `string` | yes |  |
| `file_id` | path | `string` | yes |  |
| `include` | query | `"media_links.original"` | yes | Always `media_links.original`: it adds the original's download link. |

Returns unread `Response`.

## Webhook

HMAC-SHA256 of `v0:{timestamp}:{body}` (hex) in `x-frameio-signature` after `v0=`.
Timestamp in `x-frameio-request-timestamp` (checked for age).

Webhook endpoint: `<baseUrl>/webhooks/frameio`.
