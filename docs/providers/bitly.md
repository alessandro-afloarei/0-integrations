# Bitly

Generated from [`src/catalogue/bitly.ts`](../../src/catalogue/bitly.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `bitly`, imported from `0-integrations/catalogue/bitly`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://dev.bitly.com/docs/getting-started/authentication/
- Base URL: `https://api-ssl.bitly.com/v4`

## Sign-in

### OAuth 2

The person consents at `https://bitly.com/oauth/authorize`; the code is exchanged at `https://api-ssl.bitly.com/oauth/access_token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Access token | the person, secret |  |  | For your own Bitly account: Bitly asks an app that acts for other Bitly users to sign them in with OAuth 2. Generate the token under Developer settings, API, in Bitly. Bitly names no way to narrow it: it acts as you in the organizations and groups you belong to, so it can also edit, archive and delete links, move custom back-halves, make and change QR codes, campaigns, channels, custom domains, webhooks and Bitly Sites, register a domain for an organization, change your profile and a group's settings, and start bulk uploads and exports. |

Before consenting, the person reads: “Bitly asks for no scopes: approving lets the app act as you in your organizations and groups, so it can also edit, archive and delete your links and change your QR codes, campaigns, channels, domains, webhooks and Bitly Sites, register a domain for an organization, change your profile and a group's settings, and start bulk uploads. The token stops working if you leave the account.”

- Scopes asked: —.
- Refresh: a grant with a refresh token is refreshed at `https://api-ssl.bitly.com/oauth/access_token`.
- Revoke: none declared.

```ts
import { bitly } from '0-integrations/catalogue/bitly';

// In integrations({ ... }):
entries: [bitly],
oauth: { bitly: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/bitly; the person starts with a form posted to https://app.example.com/api/integrations/connect/bitly.
const api = await app.open(bitly, connectionId, owner);
const answer = await api?.groups.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Access token | the person, secret |  |  | For your own Bitly account: Bitly asks an app that acts for other Bitly users to sign them in with OAuth 2. Generate the token under Developer settings, API, in Bitly. Bitly names no way to narrow it: it acts as you in the organizations and groups you belong to, so it can also edit, archive and delete links, move custom back-halves, make and change QR codes, campaigns, channels, custom domains, webhooks and Bitly Sites, register a domain for an organization, change your profile and a group's settings, and start bulk uploads and exports. |

```ts
import { bitly } from '0-integrations/catalogue/bitly';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(bitly, 'key')],

// The person's form posts { secret: { accessToken } } to https://app.example.com/api/integrations/connect/bitly.
const api = await app.open(bitly, connectionId, owner);
const answer = await api?.groups.list();
```

## Operations

A key ending in `?` may be missing or null.

### `groups.list`

`GET /groups` · [docs](https://dev.bitly.com/api-reference#getGroups)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization_guid` | query | a string | no | Only the groups of this organization. |

Returns an object with `groups` (a list, each an object with `guid` (a string), `name` (a string), `organization_guid` (a string), `role` (a string), `is_active` (a boolean), `bsds` (a list, each a string), `created` (a string), `modified` (a string)).

### `bitlinks.list`

`GET /groups/{group_guid}/bitlinks` · [docs](https://dev.bitly.com/api-reference#getBitlinksByGroup)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `group_guid` | path | a string | yes | The group's guid, from groups.list. |
| `size` | query | an integer | no | Links a page, 50 by default. |
| `query` | query | a string | no | Text to search for. |
| `archived` | query | a string, one of `on`, `off`, `both` | no | Archived links too: off by default. |

Returns an object with `links` (a list, each an object with `id` (a string), `link?` (a string), `long_url?` (a string), `title?` (a string), `archived?` (a boolean), `created_at?` (a string), `tags?` (a list, each a string), `expiration_at?` (a string)).

Paged (`cursor`): a walk reads the records at `links`.

### `bitlinks.get`

`GET /bitlinks/{bitlink}` · [docs](https://dev.bitly.com/api-reference#getBitlink)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `bitlink` | path | a string | yes | The link as its domain and back-half, its `/` kept: bit.ly/Gzmskv. |

Returns an object with `id` (a string), `link?` (a string), `long_url?` (a string), `title?` (a string), `archived?` (a boolean), `created_at?` (a string), `tags?` (a list, each a string), `expiration_at?` (a string), or null when it is not found.

### `bitlinks.create`

`POST /shorten` · [docs](https://dev.bitly.com/api-reference#createBitlink)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `long_url` | body | a string | yes |  |
| `domain` | body | a string | no | bit.ly by default, or a custom domain of that group: its bsds in groups.list. |
| `group_guid` | body | a string | no | The group, from groups.list; the user's default group when left out. |

Returns an object with `id` (a string), `link?` (a string), `long_url?` (a string), `title?` (a string), `archived?` (a boolean), `created_at?` (a string), `tags?` (a list, each a string), `expiration_at?` (a string).

### `bsds.list`

`GET /bsds` · [docs](https://dev.bitly.com/api-reference#getBSDs)

Returns an object with `bsds` (a list, each a string).
