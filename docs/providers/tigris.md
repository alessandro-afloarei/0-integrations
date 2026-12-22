# Tigris

Generated from [`src/catalogue/tigris.ts`](../../src/catalogue/tigris.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://www.tigrisdata.com/docs/api/s3/>
- Import: `import { tigris } from '0-integrations/catalogue/tigris'`
- Categories: storage
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{bucket}.t3.storage.dev`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters an access key pair that signs every call (AWS Signature Version 4); the secret key is never sent. Nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `bucket` | Bucket | the user | The bucket's name, as in \<bucket\>.t3.storage.dev. A name holding a dot (.) or a capital letter cannot connect. |
| `accessKeyId` | Access key ID | the user | The Access Key ID of a Tigris access key (it starts with tid\_). |
| `secretAccessKey` | Secret access key | the user, secret | Its Secret Access Key. Make the key with no bucket role, turn its Default allowed operations off, and attach an IAM policy allowing only s3:ListBucket on this bucket (an organization admin makes the policy): the app lists the bucket, and that key reads no object. Reading an object's metadata (objects.get) or downloading an object (objects.download) also needs s3:GetObject in that policy, and is refused without it; s3:GetObject lets the key do both for every object in the bucket. A ReadOnly key on the bucket also reads every object in it, and can create presigned URLs, snapshots and forks and restore archived objects. A key whose default allowed operations are on can also create buckets, list every bucket, and create other keys and policies. An Editor or Admin key reaches far more, and an Editor reads stored credentials. |

## Operations

Optional keys (`?`) are omitted when absent or null (lists default to empty).

### `api.objects.list(…)`

`GET /` · [docs](<https://www.tigrisdata.com/docs/objects/global-user-metadata/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `list-type` | query | `"2"` | yes | ListObjectsV2. |
| `prefix` | query | `string` | no | Only objects whose key begins with this prefix. |
| `max-keys` | query | `integer` | no | At most 1,000 objects a page. |

Yields `{ Key: string; LastModified?: string; ETag?: string; Size?: integer; StorageClass?: string }`.

Paged (`cursor`), read with `for await`.

### `api.objects.get(…)`

`HEAD /{key}` · [docs](<https://www.tigrisdata.com/docs/api/s3/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `key` | path, `/`-joined segments | `string` | yes | The object's key, each `/` in it kept. |

Returns response headers: `{ "content-length": integer; "content-type"?: string; etag?: string; "last-modified"?: string }` (or `null` on 404).

### `api.objects.download(…)`

`GET /{key}` · [docs](<https://www.tigrisdata.com/docs/api/s3/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `key` | path, `/`-joined segments | `string` | yes | The object's key, each `/` in it kept. |

Returns unread `Response`.

## Webhook

Header `authorization` matches the shared secret.

Webhook endpoint: `<baseUrl>/webhooks/tigris`.
