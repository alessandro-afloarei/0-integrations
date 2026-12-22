# Cloudflare R2

Generated from [`src/catalogue/cloudflarer2.ts`](../../src/catalogue/cloudflarer2.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.cloudflare.com/api/resources/r2/subresources/buckets/methods/list/>
- Import: `import { cloudflarer2 } from '0-integrations/catalogue/cloudflarer2'`
- Categories: storage
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.cloudflare.com/client/v4/accounts/{accountId}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accountId` | Account ID | the user | Your Cloudflare account ID, shown in the dashboard. |
| `apiToken` | API token | the user, secret | An account or user API token with the Workers R2 Storage Read permission, the narrowest the REST API takes: it reads every bucket of the account and each object's content. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.buckets.list(…)`

`GET /r2/buckets` · [docs](<https://developers.cloudflare.com/api/resources/r2/subresources/buckets/methods/list/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `cf-r2-jurisdiction` | header | `string` (`default`, `eu`, `us`, `fedramp`, `fedramp-high`) | no | The jurisdiction the bucket was created in. |
| `per_page` | query | `integer` | no | At most 1000 buckets a page. |
| `name_contains` | query | `string` | no | Only buckets whose name holds this phrase. |

Yields `{ name: string; creation_date?: string; location?: string; jurisdiction?: string; storage_class?: string }`.

Paged (`cursor`), read with `for await`.

### `api.objects.list(…)`

`GET /r2/buckets/{bucket_name}/objects` · [docs](<https://developers.cloudflare.com/api/resources/r2/subresources/buckets/subresources/objects/methods/list/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `bucket_name` | path | `string` | yes |  |
| `cf-r2-jurisdiction` | header | `string` (`default`, `eu`, `us`, `fedramp`, `fedramp-high`) | no | The jurisdiction the bucket was created in. |
| `prefix` | query | `string` | no | Only objects whose key begins with this prefix. |
| `delimiter` | query | `string` | no | A single character that groups keys under a common prefix. |
| `per_page` | query | `integer` | no | At most 1000 objects a page. |

Yields `{ key: string; size?: number; etag?: string; last_modified?: string; storage_class?: string; http_metadata?: { contentType?: string } }`.

Paged (`cursor`), read with `for await`.

### `api.objects.download(…)`

`GET /r2/buckets/{bucket_name}/objects/{object_key}` · [docs](<https://developers.cloudflare.com/api/resources/r2/subresources/buckets/subresources/objects/methods/get/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `bucket_name` | path | `string` | yes |  |
| `cf-r2-jurisdiction` | header | `string` (`default`, `eu`, `us`, `fedramp`, `fedramp-high`) | no | The jurisdiction the bucket was created in. |
| `object_key` | path, `/`-joined segments | `string` | yes | The object's key, its slashes kept. |

Returns unread `Response`.
