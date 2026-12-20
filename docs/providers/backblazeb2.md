# Backblaze B2

Generated from [`src/catalogue/backblazeb2.ts`](../../src/catalogue/backblazeb2.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://www.backblaze.com/apidocs/introduction-to-the-s3-compatible-api>
- Import: `import { backblazeb2 } from '0-integrations/catalogue/backblazeb2'`
- Categories: storage
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{bucket}.s3.{region}.backblazeb2.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters an access key pair that signs every call (AWS Signature Version 4); the secret key is never sent. Nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `region` | Region | the user | Your account's region, as in the bucket's Endpoint s3.\<region\>.backblazeb2.com, such as us-west-004. |
| `bucket` | Bucket | the user | The bucket's name. A name holding a dot (.) or a capital letter cannot connect; the S3-Compatible API takes no capital letter in a bucket's name. |
| `accessKeyId` | Key ID | the user | The keyID of an application key. The master application key does not work here. |
| `secretAccessKey` | Application key | the user, secret | Its applicationKey. The app lists file names and their details, reads a file's metadata and downloads a file. Allow the key this bucket alone, with no file name prefix (a key held to a prefix cannot connect). The narrowest key can only list files and their details (listFiles): it is made with Backblaze's b2\_create\_key call, signed in with a key that has writeKeys, asking listFiles alone for this bucket. Reading a file's metadata (objects.get) or downloading a file (objects.download) also needs readFiles, and is refused (403 Forbidden) without it. readFiles lets a key do both for every file in the bucket and read each file's access control list (ACL), and writeFiles and deleteFiles upload and delete files. In the web console, choose Read Only (it offers only Read and Write, Read Only or Write Only); Backblaze does not list what Read Only allows, so expect it to download every file in the bucket too. |

## Operations

Optional keys (`?`) are omitted when absent or null (lists default to empty).

### `api.objects.list(…)`

`GET /` · [docs](<https://www.backblaze.com/apidocs/s3-list-objects-v2>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `list-type` | query | `"2"` | yes | Must be set to 2 for V2 object list. |
| `prefix` | query | `string` | no | Only objects whose key begins with this prefix. |
| `max-keys` | query | `integer` | no | At most 1,000 objects a page. |

Yields `{ Key: string; LastModified?: string; ETag?: string; Size?: string; StorageClass?: string }`.

Paged (`cursor`), read with `for await`.

### `api.objects.get(…)`

`HEAD /{key}` · [docs](<https://www.backblaze.com/apidocs/s3-head-object>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `key` | path, `/`-joined segments | `string` | yes | The object's key, each `/` in it kept. |

Returns response headers: `{ "content-length": integer; "content-type"?: string; etag?: string; "last-modified"?: string }` (or `null` on 404).

### `api.objects.download(…)`

`GET /{key}` · [docs](<https://www.backblaze.com/apidocs/s3-get-object>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `key` | path, `/`-joined segments | `string` | yes | The object's key, each `/` in it kept. |

Returns unread `Response`.
