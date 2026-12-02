# Backblaze B2

Generated from [`src/catalogue/backblazeb2.ts`](../../src/catalogue/backblazeb2.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `backblazeb2`, imported from `0-integrations/catalogue/backblazeb2`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://www.backblaze.com/apidocs/introduction-to-the-s3-compatible-api
- Base URL: `https://{bucket}.s3.{region}.backblazeb2.com`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `region` | Region | the person |  |  | Your account's region, as in the bucket's Endpoint s3.<region>.backblazeb2.com, such as us-west-004. |
| `bucket` | Bucket | the person |  |  | The bucket's name. A name holding a dot (.) or a capital letter cannot connect; the S3-Compatible API takes no capital letter in a bucket's name. |
| `accessKeyId` | Key ID | the person |  |  | The keyID of an application key. The master application key does not work here. |
| `secretAccessKey` | Application key | the person, secret |  |  | Its applicationKey. The app lists file names and their details, reads a file's metadata and downloads a file. Allow the key this bucket alone, with no file name prefix (a key held to a prefix cannot connect). The narrowest key can only list files and their details (listFiles): it is made with Backblaze's b2_create_key call, signed in with a key that has writeKeys, asking listFiles alone for this bucket. Reading a file's metadata (objects.get) or downloading a file (objects.download) also needs readFiles, and is refused (403 Forbidden) without it. readFiles lets a key do both for every file in the bucket and read each file's access control list (ACL), and writeFiles and deleteFiles upload and delete files. In the web console, choose Read Only (it offers only Read and Write, Read Only or Write Only); Backblaze does not list what Read Only allows, so expect it to download every file in the bucket too. |

```ts
import { backblazeb2 } from '0-integrations/catalogue/backblazeb2';

// In integrations({ ... }):
entries: [backblazeb2],

// The person's form posts { secret: { secretAccessKey }, values: { region, bucket, accessKeyId } } to https://app.example.com/api/integrations/connect/backblazeb2.
const api = await app.open(backblazeb2, connectionId, owner);
const answer = await api?.objects.list({ "list-type": … });
```

## Operations

A key ending in `?` may be missing or null.

### `objects.list`

`GET /` · [docs](https://www.backblaze.com/apidocs/s3-list-objects-v2)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `list-type` | query | `2` | yes | Must be set to 2 for V2 object list. |
| `prefix` | query | a string | no | Only objects whose key begins with this prefix. |
| `max-keys` | query | an integer | no | At most 1,000 objects a page. |

Returns an object with `ListBucketResult` (an object with `Contents` (a list, each an object with `Key` (a string), `LastModified?` (a string), `ETag?` (a string), `Size?` (a string), `StorageClass?` (a string)), `NextContinuationToken?` (a string)).

Paged (`cursor`): a walk reads the records at `ListBucketResult.Contents`.

### `objects.get`

`HEAD /{key}` · [docs](https://www.backblaze.com/apidocs/s3-head-object)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `key` | path | a string | yes | The object's key, each `/` in it kept. |

Returns an object with `content-length` (an integer), `content-type?` (a string), `etag?` (a string), `last-modified?` (a string), or null when it is not found.

### `objects.download`

`GET /{key}` · [docs](https://www.backblaze.com/apidocs/s3-get-object)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `key` | path | a string | yes | The object's key, each `/` in it kept. |

Returns the file's bytes.
