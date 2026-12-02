# Supabase Storage

Generated from [`src/catalogue/supabasestorage.ts`](../../src/catalogue/supabasestorage.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `supabasestorage`, imported from `0-integrations/catalogue/supabasestorage`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://supabase.com/docs/guides/api/api-keys
- Base URL: `https://{projectRef}.supabase.co/storage/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `projectRef` | Project ref | the person |  |  | The first part of your project's URL: <project ref>.supabase.co. |
| `secretKey` | Secret key | the person, secret |  |  | A secret key (sb_secret_…) from Settings > API Keys. It bypasses Row Level Security and reaches every bucket of the project: keep it on your server. |

```ts
import { supabasestorage } from '0-integrations/catalogue/supabasestorage';

// In integrations({ ... }):
entries: [supabasestorage],

// The person's form posts { secret: { secretKey }, values: { projectRef } } to https://app.example.com/api/integrations/connect/supabasestorage.
const api = await app.open(supabasestorage, connectionId, owner);
const answer = await api?.buckets.list();
```

## Operations

A key ending in `?` may be missing or null.

### `buckets.list`

`GET /bucket/` · [docs](https://supabase.github.io/storage/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no |  |

Returns a list, each an object with `id` (a string), `name` (a string), `public?` (a boolean), `type?` (a string), `versioning_status?` (a string), `file_size_limit?` (an integer), `allowed_mime_types?` (a list, each a string), `created_at?` (a string), `updated_at?` (a string).

Paged (`offset`): a walk reads each answer.

### `buckets.create`

`POST /bucket/` · [docs](https://supabase.github.io/storage/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | a string | yes | The new bucket's name. |
| `public` | body | `false` | yes | The bucket stays private: its files are reached only through access control. |

Returns an object with `name` (a string).

### `objects.list`

`POST /object/list-v2/{bucketName}` · [docs](https://supabase.github.io/storage/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `bucketName` | path | a string | yes |  |
| `prefix` | body | a string | no | Only objects under this prefix. |
| `limit` | body | an integer | no | At most this many objects a page. |

Returns an object with `objects` (a list, each an object with `name` (a string), `id?` (a string), `key?` (a string), `bucket_id?` (a string), `version?` (a string), `created_at?` (a string), `updated_at?` (a string), `last_accessed_at?` (a string)).

Paged (`cursor`): a walk reads the records at `objects`.

### `objects.create`

`POST /object/{bucketName}/{path}` · [docs](https://supabase.com/docs/guides/storage/uploads/standard-uploads)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `bucketName` | path | a string | yes | The bucket the file goes in. The file is as public as this bucket: in a bucket its owner has made public, anyone with the file's address can read it. |
| `path` | path | a string | yes | The object's path in the bucket, its folders split by `/`. |
| `file` | body | the file's bytes | yes | The file's bytes; its type is the Blob's, else application/octet-stream. |

Returns an object with `Key` (a string), `Id?` (a string), `version?` (a string).

### `objects.download`

`GET /object/authenticated/{bucketName}/{path}` · [docs](https://supabase.com/docs/guides/storage/serving/downloads)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `bucketName` | path | a string | yes |  |
| `path` | path | a string | yes | The object's path in the bucket, its folders split by `/`. |

Returns the file's bytes.
