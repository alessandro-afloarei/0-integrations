# Cloudflare R2

Generated from [`src/catalogue/cloudflarer2.ts`](../../src/catalogue/cloudflarer2.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.cloudflare.com/api/resources/r2/subresources/buckets/methods/list/>
- Id: `cloudflarer2`, imported from `0-integrations/catalogue/cloudflarer2`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.cloudflare.com/client/v4/accounts/{accountId}`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accountId` | Account ID | the person |  |  | Your Cloudflare account ID, shown in the dashboard. |
| `apiToken` | API token | the person, secret |  |  | An account or user API token with the Workers R2 Storage Read permission, the narrowest the REST API takes: it reads every bucket of the account and each object's content. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.buckets.list(…)`

`GET /r2/buckets` · [docs](<https://developers.cloudflare.com/api/resources/r2/subresources/buckets/methods/list/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `cf-r2-jurisdiction` | header | a string, one of `default`, `eu`, `us`, `fedramp`, `fedramp-high` | no | The jurisdiction the bucket was created in. |
| `per_page` | query | an integer | no | At most 1000 buckets a page. |
| `name_contains` | query | a string | no | Only buckets whose name holds this phrase. |

Yields each record: an object with `name` (a string), `creation_date?` (a string), `location?` (a string), `jurisdiction?` (a string), `storage_class?` (a string).

Paged (`cursor`), read with `for await`.

### `api.objects.list(…)`

`GET /r2/buckets/{bucket_name}/objects` · [docs](<https://developers.cloudflare.com/api/resources/r2/subresources/buckets/subresources/objects/methods/list/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `bucket_name` | path | a string | yes |  |
| `cf-r2-jurisdiction` | header | a string, one of `default`, `eu`, `us`, `fedramp`, `fedramp-high` | no | The jurisdiction the bucket was created in. |
| `prefix` | query | a string | no | Only objects whose key begins with this prefix. |
| `delimiter` | query | a string | no | A single character that groups keys under a common prefix. |
| `per_page` | query | an integer | no | At most 1000 objects a page. |

Yields each record: an object with `key` (a string), `size?` (a number), `etag?` (a string), `last_modified?` (a string), `storage_class?` (a string), `http_metadata?` (an object with `contentType?` (a string)).

Paged (`cursor`), read with `for await`.

### `api.objects.download(…)`

`GET /r2/buckets/{bucket_name}/objects/{object_key}` · [docs](<https://developers.cloudflare.com/api/resources/r2/subresources/buckets/subresources/objects/methods/get/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `bucket_name` | path | a string | yes |  |
| `cf-r2-jurisdiction` | header | a string, one of `default`, `eu`, `us`, `fedramp`, `fedramp-high` | no | The jurisdiction the bucket was created in. |
| `object_key` | path, `/`-joined segments | a string | yes | The object's key, its slashes kept. |

Returns the provider's `Response`, body unread.
