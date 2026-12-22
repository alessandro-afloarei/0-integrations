# Dub

Generated from [`src/catalogue/dub.ts`](../../src/catalogue/dub.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://dub.co/docs/api-reference/authentication.md>
- Import: `import { dub } from '0-integrations/catalogue/dub'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.dub.co`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.dub` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### OAuth 2

The user consents at `https://app.dub.co/oauth/authorize`; the code is exchanged at `https://api.dub.co/oauth/token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “Approving gives the app read and write access to the workspace's links (links.write), and your name and picture (user.read, which Dub always includes): it can also update and delete every link there.”

- Redirect URI: `<baseUrl>/callback/dub`.
- Scopes: `links.write`.
- Refresh: `https://api.dub.co/oauth/token`.
- Revoke: none declared.

### Key

Use `signInWith(dub, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | For your own Dub workspace: Dub keeps API keys for internal integrations and personal projects, and asks an app other workspaces use to sign in with OAuth 2. Make one under Settings, API Keys, in the workspace; a key reaches that workspace alone. By default a key has All permissions: it can also update and delete links, domains, folders and tags, and in Dub Partners create partners and commissions, message partners, approve or reject their applications (Dub emails the partner), create discount codes and track leads and sales. Choose Restricted and give it Links (a Read only key cannot create links); Dub names no key that creates links but cannot also update and delete them. A Machine user, which holds a key instead of you, has the owner role's permissions. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.links.list(…)`

`GET /links` · [docs](<https://dub.co/docs/api-reference/links/list.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `domain` | query | `string` | no | Only the links of this domain, as ac.me. |
| `search` | query | `string` | no | Matched against each link's slug and destination URL. |
| `folderId` | query | `string` | no |  |
| `showArchived` | query | `boolean` | no | Archived links too: false by default. |
| `pageSize` | query | `integer` | no | At most 100, the default. |

Returns `{ id: string; domain: string; url: string; shortLink: string; title?: string; archived: boolean; clicks: number; createdAt: string }[]`.

### `api.links.get(…)`

`GET /links/info` · [docs](<https://dub.co/docs/api-reference/links/retrieve.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `domain` | query | `string` | no | For d.to/github, d.to. |
| `key` | query | `string` | no | For d.to/github, github. |
| `linkId` | query | `string` | no |  |
| `externalId` | query | `string` | no | The link's id in your own system. |

Require at least one set: `domain` and `key`; or `linkId`; or `externalId`.

Returns `{ id: string; domain: string; url: string; shortLink: string; title?: string; archived: boolean; clicks: number; createdAt: string }` (or `null` on 404).

### `api.links.create(…)`

`POST /links` · [docs](<https://dub.co/docs/api-reference/links/create.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `url` | body | `string` | yes | The destination URL. |
| `domain` | body | `string` | no | The workspace's primary domain (else dub.sh) when left out. |
| `key` | body | `string` | no | The slug; a random 7-character one when left out. |
| `title` | body | `string` | no | The link preview title, used when Custom Link Previews are on. |

Returns `{ id: string; domain: string; url: string; shortLink: string; title?: string; archived: boolean; clicks: number; createdAt: string }`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `dub-signature`.
Deduped on body `id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/dub`.
