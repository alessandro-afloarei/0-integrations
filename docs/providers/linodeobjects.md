# Akamai Object Storage

Generated from [`src/catalogue/linodeobjects.ts`](../../src/catalogue/linodeobjects.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://techdocs.akamai.com/linode-api/reference/get-started>
- Import: `import { linodeobjects } from '0-integrations/catalogue/linodeobjects'`
- Categories: storage
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.linode.com/v4`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.linodeobjects` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://login.linode.com/oauth/authorize`; the code is exchanged at `https://login.linode.com/oauth/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/linodeobjects`.
- Scopes: `object_storage:read_only`.
- Refresh: `https://login.linode.com/oauth/token`.
- Revoke: none declared.

### Key

Use `signInWith(linodeobjects, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `personalAccessToken` | Personal access token | the user, secret | A personal access token for your own account, with Read Only access to Object Storage, made in Cloud Manager under your profile, then API Tokens. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.buckets.list(…)`

`GET /object-storage/buckets` · [docs](<https://techdocs.akamai.com/linode-api/reference/get-object-storage-buckets>)

Yields `{ label: string; region?: string; created?: string; objects?: integer; size?: integer; endpoint_type?: string }`.

Paged (`page`), read with `for await`.

### `api.objects.list(…)`

`GET /object-storage/buckets/{regionId}/{bucket}/object-list` · [docs](<https://techdocs.akamai.com/linode-api/reference/get-object-storage-bucket-content>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `regionId` | path | `string` | yes | The bucket's region, its `region` in the bucket list. |
| `bucket` | path | `string` | yes | The bucket's name, its `label`. |
| `prefix` | query | `string` | no | Only objects whose name starts with this prefix. |
| `delimiter` | query | `string` | no | Names end at the first occurrence of this character, as folders. |
| `page_size` | query | `integer` | no | 25 to 500 objects a page, 100 by default. |

Yields `{ name: string; size?: integer; etag?: string; last_modified?: string }`.

Paged (`cursor`), read with `for await`.
