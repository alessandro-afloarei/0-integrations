# Akamai Object Storage

Generated from [`src/catalogue/linodeobjects.ts`](../../src/catalogue/linodeobjects.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://techdocs.akamai.com/linode-api/reference/get-started>
- Id: `linodeobjects`, imported from `0-integrations/catalogue/linodeobjects`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.linode.com/v4`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.linodeobjects` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://login.linode.com/oauth/authorize`; the code is exchanged at `https://login.linode.com/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/linodeobjects`.
- Scopes asked: `object_storage:read_only`.
- Refresh: a grant with a refresh token is refreshed at `https://login.linode.com/oauth/token`.
- Revoke: none declared.

### Key

Offered in place of the first sign-in by `signInWith(linodeobjects, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `personalAccessToken` | Personal access token | the person, secret |  |  | A personal access token for your own account, with Read Only access to Object Storage, made in Cloud Manager under your profile, then API Tokens. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.buckets.list(…)`

`GET /object-storage/buckets` · [docs](<https://techdocs.akamai.com/linode-api/reference/get-object-storage-buckets>)

Yields each record: an object with `label` (a string), `region?` (a string), `created?` (a string), `objects?` (an integer), `size?` (an integer), `endpoint_type?` (a string).

Paged (`page`), read with `for await`.

### `api.objects.list(…)`

`GET /object-storage/buckets/{regionId}/{bucket}/object-list` · [docs](<https://techdocs.akamai.com/linode-api/reference/get-object-storage-bucket-content>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `regionId` | path | a string | yes | The bucket's region, its `region` in the bucket list. |
| `bucket` | path | a string | yes | The bucket's name, its `label`. |
| `prefix` | query | a string | no | Only objects whose name starts with this prefix. |
| `delimiter` | query | a string | no | Names end at the first occurrence of this character, as folders. |
| `page_size` | query | an integer | no | 25 to 500 objects a page, 100 by default. |

Yields each record: an object with `name` (a string), `size?` (an integer), `etag?` (a string), `last_modified?` (a string).

Paged (`cursor`), read with `for await`.
