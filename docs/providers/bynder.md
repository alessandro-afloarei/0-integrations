# Bynder

Generated from [`src/catalogue/bynder.ts`](../../src/catalogue/bynder.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.bynder.com/getting-started>
- Import: `import { bynder } from '0-integrations/catalogue/bynder'`
- Categories: storage
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{portal}.bynder.com/api/v4`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.bynder` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://{portal}.bynder.com/v6/authentication/oauth2/auth`; the code is exchanged at `https://{portal}.bynder.com/v6/authentication/oauth2/token`; the access token is sent as a Bearer token in `authorization`.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `portal` | Bynder portal | the user | The part before .bynder.com in your portal's address. A portal at another address (on getbynder.com, or on a domain of its own) cannot connect here. |

Before consenting, the user reads: “It can read your Bynder user, the assets you can see in Bynder with their files, download locations and versions, recently removed assets, and collections with the assets in them. It never reaches more than your Bynder user can already do. Downloading a file needs Bynder's MEDIAHIGHRES role, and ARCHIVEDOWNLOAD, DOWNLOADWATERMARK or KEYVISUALSDOWNLOAD for an archived, watermarked or limited-usage asset.”

- Redirect URI: `<baseUrl>/callback/bynder`.
- Scopes: `offline`, `current.user:read`, `asset:read`, `collection:read`.
- Refresh: `https://{portal}.bynder.com/v6/authentication/oauth2/token`.
- Revoke: none declared.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.collections.list(…)`

`GET /collections` · [docs](<https://developers.bynder.com/apis/collections-api-1/versions/fa75179f-d3db-46c2-8693-3128e9d35db4>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | Collections per page, 50 by default, at most 1000. |

Yields `{ id: string; name?: string; description?: string; isPublic?: boolean; collectionCount?: integer; dateCreated?: string; dateModified?: string; userId?: string }`.

Paged (`page`), read with `for await`.

### `api.assets.list(…)`

`GET /media/` · [docs](<https://developers.bynder.com/apis/asset-management-api-1/versions/64e724cb-c252-4fd4-a0fa-ba559b3e4044>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `collectionId` | query | `string` | no | Only the assets of this collection. |
| `limit` | query | `integer` | no | Assets per page, 50 by default, at most 1000. |

Yields `{ id: string; name?: string; type?: string; extension?: string[]; fileSize?: integer; dateCreated?: string; dateModified?: string; brandId?: string }`.

Paged (`page`), read with `for await`.

### `api.assets.get(…)`

`GET /media/{id}` · [docs](<https://developers.bynder.com/apis/asset-management-api-1/versions/64e724cb-c252-4fd4-a0fa-ba559b3e4044>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; name?: string; type?: string; extension?: string[]; fileSize?: integer; dateCreated?: string; dateModified?: string; brandId?: string }`.

### `api.assets.download(…)`

`GET /media/{id}/download` · [docs](<https://developers.bynder.com/apis/download-api-1/versions/db8ee3be-70cd-48de-aa00-e2e94ab0239a>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns unread `Response`.
