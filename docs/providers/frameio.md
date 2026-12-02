# Frame.io

Generated from [`src/catalogue/frameio.ts`](../../src/catalogue/frameio.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `frameio`, imported from `0-integrations/catalogue/frameio`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.frame.io/platform/v4/docs/guides/authentication/overview
- Base URL: `https://api.frame.io/v4`

## Sign-in

### OAuth 2

The person consents at `https://ims-na1.adobelogin.com/ims/authorize/v2`; the code is exchanged at `https://ims-na1.adobelogin.com/ims/token/v3`.

Before consenting, the person reads: “Only an account administered in the Adobe Admin Console, or a Frame.io account switched to Adobe authentication, can connect. It acts as you, with everything your Frame.io roles and permissions allow, deleting and sharing included. Downloading a file also needs your permission to download it.”

- Scopes asked: `openid`, `email`, `profile`, `offline_access`, `additional_info.roles`.
- Refresh: a grant with a refresh token is refreshed at `https://ims-na1.adobelogin.com/ims/token/v3`.
- Revoke: RFC 7009 at `https://ims-na1.adobelogin.com/ims/revoke`, the refresh and access token.

```ts
import { frameio } from '0-integrations/catalogue/frameio';

// In integrations({ ... }):
entries: [frameio],
oauth: { frameio: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/frameio; the person starts with a form posted to https://app.example.com/api/integrations/connect/frameio.
const api = await app.open(frameio, connectionId, owner);
const answer = await api?.accounts.list();
```

## Operations

A key ending in `?` may be missing or null.

### `accounts.list`

`GET /accounts` · [docs](https://developer.frame.io/platform/v4/api-reference/accounts/index)

Returns an object with `data` (a list, each an object with `id` (a string), `display_name?` (a string), `storage_usage?` (an integer), `created_at?` (a string), `updated_at?` (a string)).

Paged (`nextUrl`): a walk reads the records at `data`.

### `projects.list`

`GET /accounts/{account_id}/projects` · [docs](https://developer.frame.io/platform/v4/api-reference/projects/account-projects-index)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_id` | path | a string | yes |  |

Returns an object with `data` (a list, each an object with `id` (a string), `name?` (a string), `root_folder_id?` (a string), `workspace_id?` (a string), `status?` (a string), `storage?` (an integer), `created_at?` (a string), `updated_at?` (a string)).

Paged (`nextUrl`): a walk reads the records at `data`.

### `folders.list`

`GET /accounts/{account_id}/folders/{folder_id}/folders` · [docs](https://developer.frame.io/platform/v4/api-reference/folders/list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_id` | path | a string | yes |  |
| `folder_id` | path | a string | yes | A folder, or a project's `root_folder_id`. |

Returns an object with `data` (a list, each an object with `id` (a string), `name?` (a string), `type?` (a string), `parent_id?` (a string), `project_id?` (a string), `restricted?` (a boolean), `created_at?` (a string), `updated_at?` (a string)).

Paged (`nextUrl`): a walk reads the records at `data`.

### `folders.create`

`POST /accounts/{account_id}/folders/{folder_id}/folders` · [docs](https://developer.frame.io/platform/v4/api-reference/folders/create)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_id` | path | a string | yes |  |
| `folder_id` | path | a string | yes | A folder, or a project's `root_folder_id`. |
| `data` | body | an object with `name?` (a string) | yes |  |

Returns an object with `data` (an object with `id` (a string), `name?` (a string), `type?` (a string), `parent_id?` (a string), `project_id?` (a string), `restricted?` (a boolean), `created_at?` (a string), `updated_at?` (a string)).

### `files.list`

`GET /accounts/{account_id}/folders/{folder_id}/files` · [docs](https://developer.frame.io/platform/v4/api-reference/files/list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_id` | path | a string | yes |  |
| `folder_id` | path | a string | yes | A folder, or a project's `root_folder_id`. |

Returns an object with `data` (a list, each an object with `id` (a string), `name?` (a string), `type?` (a string), `file_size?` (an integer), `media_type?` (a string), `status?` (a string), `parent_id?` (a string), `updated_at?` (a string)).

Paged (`nextUrl`): a walk reads the records at `data`.

### `files.get`

`GET /accounts/{account_id}/files/{file_id}` · [docs](https://developer.frame.io/platform/v4/api-reference/files/show)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_id` | path | a string | yes |  |
| `file_id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `name?` (a string), `type?` (a string), `file_size?` (an integer), `media_type?` (a string), `status?` (a string), `parent_id?` (a string), `updated_at?` (a string)).

### `files.download`

`GET /accounts/{account_id}/files/{file_id}` · [docs](https://developer.frame.io/platform/v4/api-reference/files/show)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_id` | path | a string | yes |  |
| `file_id` | path | a string | yes |  |
| `include` | query | `media_links.original` | yes | Always `media_links.original`: it adds the original's download link. |

Returns the file's bytes.

## Webhook

HMAC-SHA256 of `v0:{timestamp}:{body}`, hex, in the `x-frameio-signature` header after `v0=`.
The timestamp, in the `x-frameio-request-timestamp` header, is checked for age.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/frameio` once `webhooks: { secrets: { frameio: secret } }` holds the secret.
