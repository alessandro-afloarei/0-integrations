# DigitalOcean Spaces

Generated from [`src/catalogue/digitaloceanspaces.ts`](../../src/catalogue/digitaloceanspaces.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.digitalocean.com/reference/api/spaces/>
- Import: `import { digitaloceanspaces } from '0-integrations/catalogue/digitaloceanspaces'`
- Categories: storage
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{bucket}.{region}.digitaloceanspaces.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### Key

The user enters an access key pair that signs every call (AWS Signature Version 4); the secret key is never sent. Nothing to refresh or revoke.

| Field | Title | Entered by | Choices | Help |
|---|---|---|---|---|
| `region` | Region | the user | `nyc3`, `ams3`, `sfo2`, `sfo3`, `sgp1`, `lon1`, `fra1`, `tor1`, `blr1`, `syd1`, `atl1`, `ric1`, `mkc1` | The bucket's region, as in \<bucket\>.\<region\>.digitaloceanspaces.com. |
| `bucket` | Bucket | the user |  | The bucket's name. A name holding a dot (.) or a capital letter cannot connect: its host's certificate does not match a dot, and a host is sent in lowercase. |
| `accessKeyId` | Access key | the user |  | The access key of a Spaces key pair. |
| `secretAccessKey` | Secret key | the user, secret |  | Its secret. Create a Limited access key with Read on this bucket alone: the app lists it, reads an object's metadata and downloads an object, each refused without Read. Read lets the key do both for every object in it, and also read its object versions, the tags applied to an object, an object's access control list (ACL), in-progress multipart uploads and the parts already uploaded, and the bucket's region and versioning state. A bucket with a bucket policy takes no Limited access key. A Full access key reaches every bucket of the account and its settings. |

## Operations

Optional keys (`?`) are omitted when absent or null (lists default to empty).

### `api.objects.list(…)`

`GET /` · [docs](<https://docs.digitalocean.com/reference/api/spaces/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `list-type` | query | `"2"` | yes | ListObjectsV2. |
| `prefix` | query | `string` | no | Only objects whose key begins with this prefix. |
| `max-keys` | query | `integer` | no | At most 1,000 objects a page. |

Returns `{ ListBucketResult: { Contents: { Key: string; LastModified?: string; ETag?: string; Size?: integer; StorageClass?: string }[]; IsTruncated?: boolean } }`.

### `api.objects.get(…)`

`HEAD /{key}` · [docs](<https://docs.digitalocean.com/reference/api/spaces/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `key` | path, `/`-joined segments | `string` | yes | The object's key, each `/` in it kept. |

Returns response headers: `{ "content-length": integer; "content-type"?: string; etag?: string; "last-modified"?: string }` (or `null` on 404).

### `api.objects.download(…)`

`GET /{key}` · [docs](<https://docs.digitalocean.com/reference/api/spaces/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `key` | path, `/`-joined segments | `string` | yes | The object's key, each `/` in it kept. |

Returns unread `Response`.
