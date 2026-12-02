# Bynder

Generated from [`src/catalogue/bynder.ts`](../../src/catalogue/bynder.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.bynder.com/getting-started>
- Id: `bynder`, imported from `0-integrations/catalogue/bynder`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{portal}.bynder.com/api/v4`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.bynder` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://{portal}.bynder.com/v6/authentication/oauth2/auth`; the code is exchanged at `https://{portal}.bynder.com/v6/authentication/oauth2/token`; the access token is sent on every call as a Bearer token in `authorization`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `portal` | Bynder portal | the person |  |  | The part before .bynder.com in your portal's address. A portal at another address (on getbynder.com, or on a domain of its own) cannot connect here. |

Before consenting, the person reads: “It can read your Bynder user, the assets you can see in Bynder with their files, download locations and versions, recently removed assets, and collections with the assets in them. It never reaches more than your Bynder user can already do. Downloading a file needs Bynder's MEDIAHIGHRES role, and ARCHIVEDOWNLOAD, DOWNLOADWATERMARK or KEYVISUALSDOWNLOAD for an archived, watermarked or limited-usage asset.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/bynder`.
- Scopes asked: `offline`, `current.user:read`, `asset:read`, `collection:read`.
- Refresh: a grant with a refresh token is refreshed at `https://{portal}.bynder.com/v6/authentication/oauth2/token`.
- Revoke: none declared.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.collections.list(…)`

`GET /collections` · [docs](<https://developers.bynder.com/apis/collections-api-1/versions/fa75179f-d3db-46c2-8693-3128e9d35db4>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | Collections per page, 50 by default, at most 1000. |

Yields each record: an object with `id` (a string), `name?` (a string), `description?` (a string), `isPublic?` (a boolean), `collectionCount?` (an integer), `dateCreated?` (a string), `dateModified?` (a string), `userId?` (a string).

Paged (`page`), read with `for await`.

### `api.assets.list(…)`

`GET /media/` · [docs](<https://developers.bynder.com/apis/asset-management-api-1/versions/64e724cb-c252-4fd4-a0fa-ba559b3e4044>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `collectionId` | query | a string | no | Only the assets of this collection. |
| `limit` | query | an integer | no | Assets per page, 50 by default, at most 1000. |

Yields each record: an object with `id` (a string), `name?` (a string), `type?` (a string), `extension?` (a list, each a string), `fileSize?` (an integer), `dateCreated?` (a string), `dateModified?` (a string), `brandId?` (a string).

Paged (`page`), read with `for await`.

### `api.assets.get(…)`

`GET /media/{id}` · [docs](<https://developers.bynder.com/apis/asset-management-api-1/versions/64e724cb-c252-4fd4-a0fa-ba559b3e4044>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `name?` (a string), `type?` (a string), `extension?` (a list, each a string), `fileSize?` (an integer), `dateCreated?` (a string), `dateModified?` (a string), `brandId?` (a string).

### `api.assets.download(…)`

`GET /media/{id}/download` · [docs](<https://developers.bynder.com/apis/download-api-1/versions/db8ee3be-70cd-48de-aa00-e2e94ab0239a>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns the provider's `Response`, body unread.
