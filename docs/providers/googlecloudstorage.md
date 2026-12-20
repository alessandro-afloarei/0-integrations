# Google Cloud Storage

Generated from [`src/catalogue/googlecloudstorage.ts`](../../src/catalogue/googlecloudstorage.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://cloud.google.com/storage/docs/oauth-scopes>
- Import: `import { googlecloudstorage } from '0-integrations/catalogue/googlecloudstorage'`
- Categories: storage
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://storage.googleapis.com/storage/v1`
- Base `userinfo`: `https://openidconnect.googleapis.com/v1`
- Base `upload`: `https://storage.googleapis.com/upload/storage/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.googlecloudstorage` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://accounts.google.com/o/oauth2/v2/auth`; the code is exchanged at `https://oauth2.googleapis.com/token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “It can read every object, its data included, in every Cloud Storage bucket you can reach, and list buckets; it can also add objects there, replace them and delete them. It cannot change who may see an object or a bucket.”

- Redirect URI: `<baseUrl>/callback/googlecloudstorage`.
- Scopes: `openid`, `email`, `https://www.googleapis.com/auth/devstorage.read_write`.
- Refresh: `https://oauth2.googleapis.com/token`.
- Revoke: none declared.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.buckets.list(…)`

`GET /b` · [docs](<https://cloud.google.com/storage/docs/json_api/v1/buckets/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `project` | query | `string` | yes | The id of the project whose buckets are listed. |
| `prefix` | query | `string` | no | Only buckets whose names begin with this prefix. |
| `maxResults` | query | `integer` | no | At most this many buckets a page. |

Yields `{ id: string; name?: string; location?: string; storageClass?: string; timeCreated?: string; updated?: string }`.

Paged (`cursor`), read with `for await`.

### `api.objects.list(…)`

`GET /b/{bucket}/o` · [docs](<https://cloud.google.com/storage/docs/json_api/v1/objects/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `bucket` | path | `string` | yes |  |
| `prefix` | query | `string` | no | Only objects whose names begin with this prefix. |
| `maxResults` | query | `integer` | no | At most this many entries a page. |

Yields `{ id: string; name?: string; bucket?: string; generation?: string; size?: string; contentType?: string; md5Hash?: string; updated?: string }`.

Paged (`cursor`), read with `for await`.

### `api.objects.get(…)`

`GET /b/{bucket}/o/{object}` · [docs](<https://cloud.google.com/storage/docs/json_api/v1/objects/get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `bucket` | path | `string` | yes |  |
| `object` | path | `string` | yes | The object's name, sent as one encoded path segment (a `/` as `%2F`). |

Returns `{ id: string; name?: string; bucket?: string; generation?: string; size?: string; contentType?: string; md5Hash?: string; updated?: string }`.

### `api.objects.download(…)`

`GET /b/{bucket}/o/{object}` · [docs](<https://cloud.google.com/storage/docs/json_api/v1/objects/get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `bucket` | path | `string` | yes |  |
| `object` | path | `string` | yes | The object's name, sent as one encoded path segment (a `/` as `%2F`). |
| `alt` | query | `"media"` | yes | The object's data, not its metadata. |

Returns unread `Response`.

### `api.objects.create(…)`

`POST /b/{bucket}/o` on the `upload` base (`https://storage.googleapis.com/upload/storage/v1`) · [docs](<https://cloud.google.com/storage/docs/json_api/v1/objects/insert>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `bucket` | path | `string` | yes | The bucket the object goes in. The object is as public as this bucket: a new bucket is private, and in a bucket its owner has made public anyone can read it at once. |
| `name` | query | `string` | yes | The new object's name. |
| `uploadType` | query | `"media"` | yes |  |
| `ifGenerationMatch` | query | `"0"` | yes |  |
| `file` | body | `Blob` | yes |  |

Returns `{ id: string; name?: string; bucket?: string; generation?: string; size?: string; contentType?: string; md5Hash?: string; updated?: string }`.
