# Bitly

Generated from [`src/catalogue/bitly.ts`](../../src/catalogue/bitly.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://dev.bitly.com/docs/getting-started/authentication/>
- Import: `import { bitly } from '0-integrations/catalogue/bitly'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api-ssl.bitly.com/v4`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.bitly` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://bitly.com/oauth/authorize`; the code is exchanged at `https://api-ssl.bitly.com/oauth/access_token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “Bitly asks for no scopes: approving lets the app act as you in your organizations and groups, so it can also edit, archive and delete your links and change your QR codes, campaigns, channels, domains, webhooks and Bitly Sites, register a domain for an organization, change your profile and a group's settings, and start bulk uploads. The token stops working if you leave the account.”

- Redirect URI: `<baseUrl>/callback/bitly`.
- Scopes: none.
- Refresh: `https://api-ssl.bitly.com/oauth/access_token`.
- Revoke: none declared.

### Key

Use `signInWith(bitly, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accessToken` | Access token | the user, secret | For your own Bitly account: Bitly asks an app that acts for other Bitly users to sign them in with OAuth 2. Generate the token under Developer settings, API, in Bitly. Bitly names no way to narrow it: it acts as you in the organizations and groups you belong to, so it can also edit, archive and delete links, move custom back-halves, make and change QR codes, campaigns, channels, custom domains, webhooks and Bitly Sites, register a domain for an organization, change your profile and a group's settings, and start bulk uploads and exports. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.groups.list(…)`

`GET /groups` · [docs](<https://dev.bitly.com/api-reference#getGroups>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_guid` | query | `string` | no | Only the groups of this organization. |

Returns `{ groups: { guid: string; name: string; organization_guid: string; role: string; is_active: boolean; bsds: string[]; created: string; modified: string }[] }`.

### `api.bitlinks.list(…)`

`GET /groups/{group_guid}/bitlinks` · [docs](<https://dev.bitly.com/api-reference#getBitlinksByGroup>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `group_guid` | path | `string` | yes | The group's guid, from groups.list. |
| `size` | query | `integer` | no | Links a page, 50 by default. |
| `query` | query | `string` | no | Text to search for. |
| `archived` | query | `string` (`on`, `off`, `both`) | no | Archived links too: off by default. |

Yields `{ id: string; link?: string; long_url?: string; title?: string; archived?: boolean; created_at?: string; tags?: string[]; expiration_at?: string }`.

Paged (`cursor`), read with `for await`.

### `api.bitlinks.get(…)`

`GET /bitlinks/{bitlink}` · [docs](<https://dev.bitly.com/api-reference#getBitlink>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `bitlink` | path, `/`-joined segments | `string` | yes | The link as its domain and back-half, its `/` kept: bit.ly/Gzmskv. |

Returns `{ id: string; link?: string; long_url?: string; title?: string; archived?: boolean; created_at?: string; tags?: string[]; expiration_at?: string }` (or `null` on 404).

### `api.bitlinks.create(…)`

`POST /shorten` · [docs](<https://dev.bitly.com/api-reference#createBitlink>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `long_url` | body | `string` | yes |  |
| `domain` | body | `string` | no | bit.ly by default, or a custom domain of that group: its bsds in groups.list. |
| `group_guid` | body | `string` | no | The group, from groups.list; the user's default group when left out. |

Returns `{ id: string; link?: string; long_url?: string; title?: string; archived?: boolean; created_at?: string; tags?: string[]; expiration_at?: string }`.

### `api.bsds.list(…)`

`GET /bsds` · [docs](<https://dev.bitly.com/api-reference#getBSDs>)

Returns `{ bsds: string[] }`.
