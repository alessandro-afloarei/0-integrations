# Amazon S3

Generated from [`src/catalogue/amazons3.ts`](../../src/catalogue/amazons3.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.aws.amazon.com/AmazonS3/latest/userguide/VirtualHosting.html>
- Import: `import { amazons3 } from '0-integrations/catalogue/amazons3'`
- Categories: storage
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{bucket}.s3.{region}.amazonaws.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters an access key pair that signs every call (AWS Signature Version 4); the secret key is never sent. Nothing to refresh or revoke.

| Field | Title | Entered by | Choices | Help |
|---|---|---|---|---|
| `region` | Region | the user | `us-east-2`, `us-east-1`, `us-west-1`, `us-west-2`, `af-south-1`, `ap-east-1`, `ap-south-2`, `ap-southeast-3`, `ap-southeast-5`, `ap-southeast-4`, `ap-south-1`, `ap-southeast-6`, `ap-northeast-3`, `ap-northeast-2`, `ap-southeast-1`, `ap-southeast-2`, `ap-east-2`, `ap-southeast-7`, `ap-northeast-1`, `ca-central-1`, `ca-west-1`, `eu-central-1`, `eu-west-1`, `eu-west-2`, `eu-south-1`, `eu-west-3`, `eu-south-2`, `eu-north-1`, `eu-central-2`, `il-central-1`, `mx-central-1`, `me-south-1`, `me-central-1`, `sa-east-1`, `us-gov-east-1`, `us-gov-west-1` | The bucket's region, as in \<bucket\>.s3.\<region\>.amazonaws.com. |
| `bucket` | Bucket | the user |  | The bucket's name. A name holding a dot (.) cannot connect: its host's certificate does not match it. Nor can a directory bucket (S3 Express One Zone). Nor can an older bucket whose name holds a capital letter or an underscore. |
| `accessKeyId` | Access key ID | the user |  | The access key ID of an IAM user made for this app alone. |
| `secretAccessKey` | Secret access key | the user, secret |  | Its secret access key. Give that IAM user a policy that allows s3:ListBucket on this bucket and nothing else: the app lists the bucket's objects, and that permission does not open them. Reading an object's metadata (objects.get) or downloading an object (objects.download) also needs s3:GetObject on the bucket's objects, and is refused without it. s3:GetObject lets the key do both for every object in the bucket, and also read an object's attributes, the parts of an object uploaded in parts and its torrent file, query an object's contents with SQL, and sign links that let anyone download an object for a while. A download of an object encrypted with a customer managed AWS KMS key is also refused unless the IAM user may use kms:Decrypt on that key. Your account's root user has complete access to every bucket and setting, so never use its key. AWS advises a role, not an IAM user's key, for another company's service; replace this key when needed. |

## Operations

Optional keys (`?`) are omitted when absent or null (lists default to empty).

### `api.objects.list(…)`

`GET /` · [docs](<https://docs.aws.amazon.com/AmazonS3/latest/API/API_ListObjectsV2.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `list-type` | query | `"2"` | yes | ListObjectsV2. |
| `prefix` | query | `string` | no | Only objects whose key begins with this prefix. |
| `max-keys` | query | `integer` | no | At most 1,000 objects a page. |

Yields `{ Key: string; LastModified?: string; ETag?: string; Size?: integer; StorageClass?: string }`.

Paged (`cursor`), read with `for await`.

### `api.objects.get(…)`

`HEAD /{key}` · [docs](<https://docs.aws.amazon.com/AmazonS3/latest/API/API_HeadObject.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `key` | path, `/`-joined segments | `string` | yes | The object's key, each `/` in it kept. |

Returns response headers: `{ "content-length": integer; "content-type"?: string; etag?: string; "last-modified"?: string }` (or `null` on 404).

### `api.objects.download(…)`

`GET /{key}` · [docs](<https://docs.aws.amazon.com/AmazonS3/latest/API/API_GetObject.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `key` | path, `/`-joined segments | `string` | yes | The object's key, each `/` in it kept. |

Returns unread `Response`.
