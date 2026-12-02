# DigitalOcean Spaces

Generated from [`src/catalogue/digitaloceanspaces.ts`](../../src/catalogue/digitaloceanspaces.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.digitalocean.com/reference/api/spaces/>
- Id: `digitaloceanspaces`, imported from `0-integrations/catalogue/digitaloceanspaces`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{bucket}.{region}.digitaloceanspaces.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### Key

The person enters an access key pair that signs every call (AWS Signature Version 4); the secret key itself is never sent. Nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `region` | Region | the person |  | `nyc3`, `ams3`, `sfo2`, `sfo3`, `sgp1`, `lon1`, `fra1`, `tor1`, `blr1`, `syd1`, `atl1`, `ric1`, `mkc1` | The bucket's region, as in \<bucket\>.\<region\>.digitaloceanspaces.com. |
| `bucket` | Bucket | the person |  |  | The bucket's name. A name holding a dot (.) or a capital letter cannot connect: its host's certificate does not match a dot, and a host is sent in lowercase. |
| `accessKeyId` | Access key | the person |  |  | The access key of a Spaces key pair. |
| `secretAccessKey` | Secret key | the person, secret |  |  | Its secret. Create a Limited access key with Read on this bucket alone: the app lists it, reads an object's metadata and downloads an object, each refused without Read. Read lets the key do both for every object in it, and also read its object versions, the tags applied to an object, an object's access control list (ACL), in-progress multipart uploads and the parts already uploaded, and the bucket's region and versioning state. A bucket with a bucket policy takes no Limited access key. A Full access key reaches every bucket of the account and its settings. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key, except a list, which is then empty.

### `api.objects.list(…)`

`GET /` · [docs](<https://docs.digitalocean.com/reference/api/spaces/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `list-type` | query | `2` | yes | ListObjectsV2. |
| `prefix` | query | a string | no | Only objects whose key begins with this prefix. |
| `max-keys` | query | an integer | no | At most 1,000 objects a page. |

Returns an object with `ListBucketResult` (an object with `Contents` (a list, each an object with `Key` (a string), `LastModified?` (a string), `ETag?` (a string), `Size?` (an integer), `StorageClass?` (a string)), `IsTruncated?` (a boolean)).

### `api.objects.get(…)`

`HEAD /{key}` · [docs](<https://docs.digitalocean.com/reference/api/spaces/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `key` | path, `/`-joined segments | a string | yes | The object's key, each `/` in it kept. |

Returns the response's headers: an object with `content-length` (an integer), `content-type?` (a string), `etag?` (a string), `last-modified?` (a string), or `null` when it is not found.

### `api.objects.download(…)`

`GET /{key}` · [docs](<https://docs.digitalocean.com/reference/api/spaces/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `key` | path, `/`-joined segments | a string | yes | The object's key, each `/` in it kept. |

Returns the provider's `Response`, body unread.
