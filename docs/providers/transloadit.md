# Transloadit

Generated from [`src/catalogue/transloadit.ts`](../../src/catalogue/transloadit.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `transloadit`, imported from `0-integrations/catalogue/transloadit`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://transloadit.com/docs/api/authentication
- Base URL: `https://api2.transloadit.com`

## Sign-in

### OAuth 2

The person consents at `https://transloadit.com/c/oauth/authorize`; the code is exchanged at `https://api2.transloadit.com/token`.

Before consenting, the person reads: “Transloadit's Storage reads need write access too, so the app could also move and rename the files and folders of the Workspace you approve, and delete its assets.”

- Scopes asked: `dam:read`, `dam:write`.
- Refresh: a grant with a refresh token is refreshed at `https://api2.transloadit.com/token`.
- Revoke: RFC 7009 at `https://api2.transloadit.com/oauth/revoke`, the refresh and access token.

```ts
import { transloadit } from '0-integrations/catalogue/transloadit';

// In integrations({ ... }):
entries: [transloadit],
oauth: { transloadit: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/transloadit; the person starts with a form posted to https://app.example.com/api/integrations/connect/transloadit.
const api = await app.open(transloadit, connectionId, owner);
const answer = await api?.assets.list({ params: … });
```

### Token

What the person enters is posted to `https://api2.transloadit.com/token` for a short-lived token, asked again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `authKey` | Auth Key | the person |  |  | An Auth Key you create in the Workspace's Console, allowed only the dam:read and dam:write scopes. A canceled Workspace cannot sign in with it. |
| `authSecret` | Auth Secret | the person, secret |  |  | That Auth Key's secret. Keep it on your server. |

```ts
import { transloadit } from '0-integrations/catalogue/transloadit';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(transloadit, 'token')],

// The person's form posts { secret: { authSecret }, values: { authKey } } to https://app.example.com/api/integrations/connect/transloadit.
const api = await app.open(transloadit, connectionId, owner);
const answer = await api?.assets.list({ params: … });
```

## Operations

A key ending in `?` may be missing or null.

### `assets.list`

`GET /dam/assets` · [docs](https://transloadit.com/docs/api/dam-assets-get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `params` | query | a string | yes | A JSON object, `{}` at least, of `prefix`, `search`, `limit` (100 by default, at most 500) and `cursor` (the last `next_cursor`, with the same prefix and search). |

Returns an object with `assets` (a list, each an object with `asset_id` (a string), `version_id?` (a string), `path?` (a string), `mime?` (a string), `size?` (an integer), `sha256?` (a string), `workspace?` (a string)), `next_cursor?` (a string), `workspace?` (a string).

### `assets.get`

`GET /dam/assets/{assetId}` · [docs](https://transloadit.com/docs/api/dam-assets-asset-id-get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `assetId` | path | a string | yes | 22 characters. |
| `params` | query | a string | yes | A JSON object, `{}` at least; `version_id` reads a retained version. |

Returns an object with `asset` (an object with `asset_id` (a string), `version_id?` (a string), `path?` (a string), `mime?` (a string), `size?` (an integer), `sha256?` (a string), `workspace?` (a string)).

### `folders.list`

`GET /dam/folders` · [docs](https://transloadit.com/docs/api/dam-folders-get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `params` | query | a string | yes | A JSON object, `{}` at least, of `prefix`, `search`, `limit` (100 by default, at most 500) and `cursor` (the last `next_cursor`, with the same prefix and search). |

Returns an object with `folders` (a list, each an object with `path` (a string)), `next_cursor?` (a string).
