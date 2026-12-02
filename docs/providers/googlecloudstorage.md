# Google Cloud Storage

Generated from [`src/catalogue/googlecloudstorage.ts`](../../src/catalogue/googlecloudstorage.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `googlecloudstorage`, imported from `0-integrations/catalogue/googlecloudstorage`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://cloud.google.com/storage/docs/oauth-scopes
- Base URL: `https://storage.googleapis.com/storage/v1`

## Sign-in

### OAuth 2

The person consents at `https://accounts.google.com/o/oauth2/v2/auth`; the code is exchanged at `https://oauth2.googleapis.com/token`.

Before consenting, the person reads: “It can read every object, its data included, in every Cloud Storage bucket you can reach, and list buckets; it can also add objects there, replace them and delete them. It cannot change who may see an object or a bucket.”

- Scopes asked: `openid`, `email`, `https://www.googleapis.com/auth/devstorage.read_write`.
- Refresh: a grant with a refresh token is refreshed at `https://oauth2.googleapis.com/token`.
- Revoke: none declared.

```ts
import { googlecloudstorage } from '0-integrations/catalogue/googlecloudstorage';

// In integrations({ ... }):
entries: [googlecloudstorage],
oauth: { googlecloudstorage: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/googlecloudstorage; the person starts with a form posted to https://app.example.com/api/integrations/connect/googlecloudstorage.
const api = await app.open(googlecloudstorage, connectionId, owner);
const answer = await api?.buckets.list({ project: … });
```

## Operations

A key ending in `?` may be missing or null.

### `buckets.list`

`GET /b` · [docs](https://cloud.google.com/storage/docs/json_api/v1/buckets/list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `project` | query | a string | yes | The id of the project whose buckets are listed. |
| `prefix` | query | a string | no | Only buckets whose names begin with this prefix. |
| `maxResults` | query | an integer | no | At most this many buckets a page. |

Returns an object with `items?` (a list, each an object with `id` (a string), `name?` (a string), `location?` (a string), `storageClass?` (a string), `timeCreated?` (a string), `updated?` (a string)), `nextPageToken?` (a string).

Paged (`cursor`): a walk reads the records at `items`.

### `objects.list`

`GET /b/{bucket}/o` · [docs](https://cloud.google.com/storage/docs/json_api/v1/objects/list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `bucket` | path | a string | yes |  |
| `prefix` | query | a string | no | Only objects whose names begin with this prefix. |
| `maxResults` | query | an integer | no | At most this many entries a page. |

Returns an object with `items?` (a list, each an object with `id` (a string), `name?` (a string), `bucket?` (a string), `generation?` (a string), `size?` (a string), `contentType?` (a string), `md5Hash?` (a string), `updated?` (a string)), `nextPageToken?` (a string).

Paged (`cursor`): a walk reads the records at `items`.

### `objects.get`

`GET /b/{bucket}/o/{object}` · [docs](https://cloud.google.com/storage/docs/json_api/v1/objects/get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `bucket` | path | a string | yes |  |
| `object` | path | a string | yes | The object's name, sent as one encoded path segment (a `/` as `%2F`). |

Returns an object with `id` (a string), `name?` (a string), `bucket?` (a string), `generation?` (a string), `size?` (a string), `contentType?` (a string), `md5Hash?` (a string), `updated?` (a string).

### `objects.download`

`GET /b/{bucket}/o/{object}` · [docs](https://cloud.google.com/storage/docs/json_api/v1/objects/get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `bucket` | path | a string | yes |  |
| `object` | path | a string | yes | The object's name, sent as one encoded path segment (a `/` as `%2F`). |
| `alt` | query | `media` | yes | The object's data, not its metadata. |

Returns the file's bytes.

### `objects.create`

`POST /b/{bucket}/o` on the `upload` base · [docs](https://cloud.google.com/storage/docs/json_api/v1/objects/insert)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `bucket` | path | a string | yes | The bucket the object goes in. The object is as public as this bucket: a new bucket is private, and in a bucket its owner has made public anyone can read it at once. |
| `name` | query | a string | yes | The new object's name. |
| `uploadType` | query | `media` | yes |  |
| `ifGenerationMatch` | query | `0` | yes |  |
| `file` | body | the file's bytes | yes |  |

Returns an object with `id` (a string), `name?` (a string), `bucket?` (a string), `generation?` (a string), `size?` (a string), `contentType?` (a string), `md5Hash?` (a string), `updated?` (a string).
