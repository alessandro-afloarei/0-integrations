# Transloadit

Generated from [`src/catalogue/transloadit.ts`](../../src/catalogue/transloadit.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://transloadit.com/docs/api/authentication>
- Id: `transloadit`, imported from `0-integrations/catalogue/transloadit`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api2.transloadit.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.transloadit` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### OAuth 2

The person consents at `https://transloadit.com/c/oauth/authorize`; the code is exchanged at `https://api2.transloadit.com/token`; the access token is sent on every call as a Bearer token in `authorization`.

Before consenting, the person reads: “Transloadit's Storage reads need write access too, so the app could also move and rename the files and folders of the Workspace you approve, and delete its assets.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/transloadit`.
- Scopes asked: `dam:read`, `dam:write`.
- Refresh: a grant with a refresh token is refreshed at `https://api2.transloadit.com/token`.
- Revoke: RFC 7009 at `https://api2.transloadit.com/oauth/revoke`, sending the refresh token, else the access token.

### Token

Offered in place of the first sign-in by `signInWith(transloadit, 'token')` in `entries`.

What the person enters is posted to `https://api2.transloadit.com/token` for a short-lived token, sent on every call as a Bearer token in `authorization` and asked for again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `authKey` | Auth Key | the person |  |  | An Auth Key you create in the Workspace's Console, allowed only the dam:read and dam:write scopes. A canceled Workspace cannot sign in with it. |
| `authSecret` | Auth Secret | the person, secret |  |  | That Auth Key's secret. Keep it on your server. |

- Scopes asked: `dam:read`, `dam:write`.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.assets.list(…)`

`GET /dam/assets` · [docs](<https://transloadit.com/docs/api/dam-assets-get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `params` | query | a string | yes | A JSON object, `{}` at least, of `prefix`, `search`, `limit` (100 by default, at most 500) and `cursor` (the last `next_cursor`, with the same prefix and search). |

Returns an object with `assets` (a list, each an object with `asset_id` (a string), `version_id?` (a string), `path?` (a string), `mime?` (a string), `size?` (an integer), `sha256?` (a string), `workspace?` (a string)), `next_cursor?` (a string), `workspace?` (a string).

### `api.assets.get(…)`

`GET /dam/assets/{assetId}` · [docs](<https://transloadit.com/docs/api/dam-assets-asset-id-get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `assetId` | path | a string | yes | 22 characters. |
| `params` | query | a string | yes | A JSON object, `{}` at least; `version_id` reads a retained version. |

Returns an object with `asset` (an object with `asset_id` (a string), `version_id?` (a string), `path?` (a string), `mime?` (a string), `size?` (an integer), `sha256?` (a string), `workspace?` (a string)).

### `api.folders.list(…)`

`GET /dam/folders` · [docs](<https://transloadit.com/docs/api/dam-folders-get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `params` | query | a string | yes | A JSON object, `{}` at least, of `prefix`, `search`, `limit` (100 by default, at most 500) and `cursor` (the last `next_cursor`, with the same prefix and search). |

Returns an object with `folders` (a list, each an object with `path` (a string)), `next_cursor?` (a string).
