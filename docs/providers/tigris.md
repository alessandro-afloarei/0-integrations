# Tigris

Generated from [`src/catalogue/tigris.ts`](../../src/catalogue/tigris.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://www.tigrisdata.com/docs/api/s3/>
- Id: `tigris`, imported from `0-integrations/catalogue/tigris`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{bucket}.t3.storage.dev`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters an access key pair that signs every call (AWS Signature Version 4); the secret key itself is never sent. Nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `bucket` | Bucket | the person |  |  | The bucket's name, as in \<bucket\>.t3.storage.dev. A name holding a dot (.) or a capital letter cannot connect. |
| `accessKeyId` | Access key ID | the person |  |  | The Access Key ID of a Tigris access key (it starts with tid\_). |
| `secretAccessKey` | Secret access key | the person, secret |  |  | Its Secret Access Key. Make the key with no bucket role, turn its Default allowed operations off, and attach an IAM policy allowing only s3:ListBucket on this bucket (an organization admin makes the policy): the app lists the bucket, and that key reads no object. Reading an object's metadata (objects.get) or downloading an object (objects.download) also needs s3:GetObject in that policy, and is refused without it; s3:GetObject lets the key do both for every object in the bucket. A ReadOnly key on the bucket also reads every object in it, and can create presigned URLs, snapshots and forks and restore archived objects. A key whose default allowed operations are on can also create buckets, list every bucket, and create other keys and policies. An Editor or Admin key reaches far more, and an Editor reads stored credentials. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key, except a list, which is then empty.

### `api.objects.list(…)`

`GET /` · [docs](<https://www.tigrisdata.com/docs/objects/global-user-metadata/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `list-type` | query | `2` | yes | ListObjectsV2. |
| `prefix` | query | a string | no | Only objects whose key begins with this prefix. |
| `max-keys` | query | an integer | no | At most 1,000 objects a page. |

Yields each record: an object with `Key` (a string), `LastModified?` (a string), `ETag?` (a string), `Size?` (an integer), `StorageClass?` (a string).

Paged (`cursor`), read with `for await`.

### `api.objects.get(…)`

`HEAD /{key}` · [docs](<https://www.tigrisdata.com/docs/api/s3/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `key` | path, `/`-joined segments | a string | yes | The object's key, each `/` in it kept. |

Returns the response's headers: an object with `content-length` (an integer), `content-type?` (a string), `etag?` (a string), `last-modified?` (a string), or `null` when it is not found.

### `api.objects.download(…)`

`GET /{key}` · [docs](<https://www.tigrisdata.com/docs/api/s3/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `key` | path, `/`-joined segments | a string | yes | The object's key, each `/` in it kept. |

Returns the provider's `Response`, body unread.

## Webhook

The `authorization` header is the secret itself.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/tigris`.
