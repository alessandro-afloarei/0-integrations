# Tigris

Generated from [`src/catalogue/tigris.ts`](../../src/catalogue/tigris.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `tigris`, imported from `0-integrations/catalogue/tigris`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://www.tigrisdata.com/docs/api/s3/
- Base URL: `https://{bucket}.t3.storage.dev`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `bucket` | Bucket | the person |  |  | The bucket's name, as in <bucket>.t3.storage.dev. A name holding a dot (.) or a capital letter cannot connect. |
| `accessKeyId` | Access key ID | the person |  |  | The Access Key ID of a Tigris access key (it starts with tid_). |
| `secretAccessKey` | Secret access key | the person, secret |  |  | Its Secret Access Key. Make the key with no bucket role, turn its Default allowed operations off, and attach an IAM policy allowing only s3:ListBucket on this bucket (an organization admin makes the policy): the app lists the bucket, and that key reads no object. Reading an object's metadata (objects.get) or downloading an object (objects.download) also needs s3:GetObject in that policy, and is refused without it; s3:GetObject lets the key do both for every object in the bucket. A ReadOnly key on the bucket also reads every object in it, and can create presigned URLs, snapshots and forks and restore archived objects. A key whose default allowed operations are on can also create buckets, list every bucket, and create other keys and policies. An Editor or Admin key reaches far more, and an Editor reads stored credentials. |

```ts
import { tigris } from '0-integrations/catalogue/tigris';

// In integrations({ ... }):
entries: [tigris],

// The person's form posts { secret: { secretAccessKey }, values: { bucket, accessKeyId } } to https://app.example.com/api/integrations/connect/tigris.
const api = await app.open(tigris, connectionId, owner);
const answer = await api?.objects.list({ "list-type": … });
```

## Operations

A key ending in `?` may be missing or null.

### `objects.list`

`GET /` · [docs](https://www.tigrisdata.com/docs/objects/global-user-metadata/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `list-type` | query | `2` | yes | ListObjectsV2. |
| `prefix` | query | a string | no | Only objects whose key begins with this prefix. |
| `max-keys` | query | an integer | no | At most 1,000 objects a page. |

Returns an object with `ListBucketResult` (an object with `Contents` (a list, each an object with `Key` (a string), `LastModified?` (a string), `ETag?` (a string), `Size?` (an integer), `StorageClass?` (a string)), `NextContinuationToken?` (a string)).

Paged (`cursor`): a walk reads the records at `ListBucketResult.Contents`.

### `objects.get`

`HEAD /{key}` · [docs](https://www.tigrisdata.com/docs/api/s3/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `key` | path | a string | yes | The object's key, each `/` in it kept. |

Returns an object with `content-length` (an integer), `content-type?` (a string), `etag?` (a string), `last-modified?` (a string), or null when it is not found.

### `objects.download`

`GET /{key}` · [docs](https://www.tigrisdata.com/docs/api/s3/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `key` | path | a string | yes | The object's key, each `/` in it kept. |

Returns the file's bytes.

## Webhook

The `authorization` header is the secret itself.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/tigris` once `webhooks: { secrets: { tigris: secret } }` holds the secret.
