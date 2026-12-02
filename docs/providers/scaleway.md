# Scaleway Object Storage

Generated from [`src/catalogue/scaleway.ts`](../../src/catalogue/scaleway.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://www.scaleway.com/en/docs/object-storage/api-clients/s3-api-support/>
- Id: `scaleway`, imported from `0-integrations/catalogue/scaleway`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{bucket}.s3.{region}.scw.cloud`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### Key

The person enters an access key pair that signs every call (AWS Signature Version 4); the secret key itself is never sent. Nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `region` | Region | the person |  | `fr-par`, `nl-ams`, `pl-waw`, `it-mil` | The bucket's region, as in \<bucket\>.s3.\<region\>.scw.cloud. |
| `bucket` | Bucket | the person |  |  | The bucket's name. A name holding a dot (.) or a capital letter cannot connect: its host's certificate does not match a dot, and a host is sent in lowercase. |
| `accessKeyId` | Access key | the person |  |  | The access key of a Scaleway API key whose preferred Project is the bucket's. |
| `secretAccessKey` | Secret key | the person, secret |  |  | Its secret key. Make the key for an IAM application given ObjectStorageObjectsRead in the bucket's Project: the app lists this bucket, reads an object's metadata and downloads an object, each refused without that permission. That permission also lets the key read every object of every bucket in the Project, with its versions, tags, access control list (ACL), attributes, legal hold and retention, each bucket's object lock settings, and the multipart uploads in progress and their parts. If the bucket has a bucket policy, the policy must allow this application s3:ListBucket, and s3:GetObject to read an object's metadata or download an object (each refused without it; s3:GetObject lets the key do both for every object in the bucket), since such a bucket allows only what its policy names. A key with ObjectStorageFullAccess can also write and delete. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key, except a list, which is then empty.

### `api.objects.list(…)`

`GET /` · [docs](<https://www.scaleway.com/en/docs/object-storage/api-clients/bucket-operations/#listobjects>)

Returns an object with `ListBucketResult` (an object with `Contents` (a list, each an object with `Key` (a string), `LastModified?` (a string), `ETag?` (a string), `Size?` (a string), `StorageClass?` (a string)), `IsTruncated?` (a string)).

### `api.objects.get(…)`

`HEAD /{key}` · [docs](<https://www.scaleway.com/en/docs/object-storage/api-clients/object-operations/#headobject>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `key` | path, `/`-joined segments | a string | yes | The object's key, each `/` in it kept. |

Returns the response's headers: an object with `content-length` (an integer), `content-type?` (a string), `etag?` (a string), `last-modified?` (a string).

### `api.objects.download(…)`

`GET /{key}` · [docs](<https://www.scaleway.com/en/docs/object-storage/api-clients/object-operations/#getobject>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `key` | path, `/`-joined segments | a string | yes | The object's key, each `/` in it kept. |

Returns the provider's `Response`, body unread.
