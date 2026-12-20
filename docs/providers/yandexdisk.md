# Yandex Disk

Generated from [`src/catalogue/yandexdisk.ts`](../../src/catalogue/yandexdisk.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://yandex.ru/dev/id/doc/en/codes/code-url>
- Import: `import { yandexdisk } from '0-integrations/catalogue/yandexdisk'`
- Categories: storage
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://cloud-api.yandex.net/v1/disk`
- Base `login`: `https://login.yandex.ru`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.yandexdisk` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://oauth.yandex.com/authorize`; the code is exchanged at `https://oauth.yandex.com/token`; the access token is sent in the `authorization` header as `OAuth {token}`.

Before consenting, the user reads: “It can read every file on your Yandex Disk, its contents included, and information about your Disk.”

- Redirect URI: `<baseUrl>/callback/yandexdisk`.
- Scopes: `cloud_api:disk.read`, `cloud_api:disk.info`.
- Refresh: `https://oauth.yandex.com/token`.
- Revoke: none declared.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.resources.list(…)`

`GET /resources/files` · [docs](<https://yandex.ru/dev/yandex-360/disk/rest/en/reference/all-files>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 20 by default. |

Yields `{ path: string; name?: string; type?: string; size?: integer; mime_type?: string; created?: string; modified?: string }`.

Paged (`offset`), read with `for await`.

### `api.resources.get(…)`

`GET /resources` · [docs](<https://yandex.ru/dev/yandex-360/disk/rest/en/reference/meta>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `path` | query | `string` | yes | The resource's path from the Disk's root: `/foo` or `disk:/foo`. |
| `limit` | query | `integer` | no | 20 by default. |
| `offset` | query | `integer` | no | The folder's children skipped, from 0. |

Returns `{ path: string; name?: string; type?: string; size?: integer; mime_type?: string; created?: string; modified?: string; _embedded?: { items?: { path: string; name?: string; type?: string; size?: integer; mime_type?: string; created?: string; modified?: string }[]; limit?: integer; offset?: integer; total?: integer } }`.

### `api.space.get(…)`

`GET /` · [docs](<https://yandex.ru/dev/yandex-360/disk/rest/en/reference/capacity>)

Returns `{ total_space?: integer; used_space?: integer; trash_size?: integer }`.
