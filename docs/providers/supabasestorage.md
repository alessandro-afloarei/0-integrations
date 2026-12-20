# Supabase Storage

Generated from [`src/catalogue/supabasestorage.ts`](../../src/catalogue/supabasestorage.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://supabase.com/docs/guides/api/api-keys>
- Import: `import { supabasestorage } from '0-integrations/catalogue/supabasestorage'`
- Categories: storage
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{projectRef}.supabase.co/storage/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `apikey` header as `{secretKey}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `projectRef` | Project ref | the user | The first part of your project's URL: \<project ref\>.supabase.co. |
| `secretKey` | Secret key | the user, secret | A secret key (sb\_secret\_…) from Settings \> API Keys. It bypasses Row Level Security and reaches every bucket of the project: keep it on your server. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.buckets.list(…)`

`GET /bucket/` · [docs](<https://supabase.github.io/storage/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `limit` | query | `integer` | no |

Yields `{ id: string; name: string; public?: boolean; type?: string; versioning_status?: string; file_size_limit?: integer; allowed_mime_types?: string[]; created_at?: string; updated_at?: string }`.

Paged (`offset`), read with `for await`.

### `api.buckets.create(…)`

`POST /bucket/` · [docs](<https://supabase.github.io/storage/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | `string` | yes | The new bucket's name. |
| `public` | body | `false` | yes | The bucket stays private: its files are reached only through access control. |

Returns `{ name: string }`.

### `api.objects.list(…)`

`POST /object/list-v2/{bucketName}` · [docs](<https://supabase.github.io/storage/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `bucketName` | path | `string` | yes |  |
| `prefix` | body | `string` | no | Only objects under this prefix. |
| `limit` | body | `integer` | no | At most this many objects a page. |

Yields `{ name: string; id?: string; key?: string; bucket_id?: string; version?: string; created_at?: string; updated_at?: string; last_accessed_at?: string }`.

Paged (`cursor`), read with `for await`.

### `api.objects.create(…)`

`POST /object/{bucketName}/{path}` · [docs](<https://supabase.com/docs/guides/storage/uploads/standard-uploads>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `bucketName` | path | `string` | yes | The bucket the file goes in. The file is as public as this bucket: in a bucket its owner has made public, anyone with the file's address can read it. |
| `path` | path, `/`-joined segments | `string` | yes | The object's path in the bucket, its folders split by `/`. |
| `file` | body | `Blob` | yes | The file's bytes; its type is the Blob's, else application/octet-stream. |

Returns `{ Key: string; Id?: string; version?: string }`.

### `api.objects.download(…)`

`GET /object/authenticated/{bucketName}/{path}` · [docs](<https://supabase.com/docs/guides/storage/serving/downloads>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `bucketName` | path | `string` | yes |  |
| `path` | path, `/`-joined segments | `string` | yes | The object's path in the bucket, its folders split by `/`. |

Returns unread `Response`.
