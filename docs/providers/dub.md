# Dub

Generated from [`src/catalogue/dub.ts`](../../src/catalogue/dub.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `dub`, imported from `0-integrations/catalogue/dub`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://dub.co/docs/api-reference/authentication.md
- Base URL: `https://api.dub.co`

## Sign-in

### OAuth 2

The person consents at `https://app.dub.co/oauth/authorize`; the code is exchanged at `https://api.dub.co/oauth/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Dub workspace: Dub keeps API keys for internal integrations and personal projects, and asks an app other workspaces use to sign in with OAuth 2. Make one under Settings, API Keys, in the workspace; a key reaches that workspace alone. By default a key has All permissions: it can also update and delete links, domains, folders and tags, and in Dub Partners create partners and commissions, message partners, approve or reject their applications (Dub emails the partner), create discount codes and track leads and sales. Choose Restricted and give it Links (a Read only key cannot create links); Dub names no key that creates links but cannot also update and delete them. A Machine user, which holds a key instead of you, has the owner role's permissions. |

Before consenting, the person reads: “Approving gives the app read and write access to the workspace's links (links.write), and your name and picture (user.read, which Dub always includes): it can also update and delete every link there.”

- Scopes asked: `links.write`.
- Refresh: a grant with a refresh token is refreshed at `https://api.dub.co/oauth/token`.
- Revoke: none declared.

```ts
import { dub } from '0-integrations/catalogue/dub';

// In integrations({ ... }):
entries: [dub],
oauth: { dub: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/dub; the person starts with a form posted to https://app.example.com/api/integrations/connect/dub.
const api = await app.open(dub, connectionId, owner);
const answer = await api?.links.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Dub workspace: Dub keeps API keys for internal integrations and personal projects, and asks an app other workspaces use to sign in with OAuth 2. Make one under Settings, API Keys, in the workspace; a key reaches that workspace alone. By default a key has All permissions: it can also update and delete links, domains, folders and tags, and in Dub Partners create partners and commissions, message partners, approve or reject their applications (Dub emails the partner), create discount codes and track leads and sales. Choose Restricted and give it Links (a Read only key cannot create links); Dub names no key that creates links but cannot also update and delete them. A Machine user, which holds a key instead of you, has the owner role's permissions. |

```ts
import { dub } from '0-integrations/catalogue/dub';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(dub, 'key')],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/dub.
const api = await app.open(dub, connectionId, owner);
const answer = await api?.links.list();
```

## Operations

A key ending in `?` may be missing or null.

### `links.list`

`GET /links` · [docs](https://dub.co/docs/api-reference/links/list.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `domain` | query | a string | no | Only the links of this domain, as ac.me. |
| `search` | query | a string | no | Matched against each link's slug and destination URL. |
| `folderId` | query | a string | no |  |
| `showArchived` | query | a boolean | no | Archived links too: false by default. |
| `pageSize` | query | an integer | no | At most 100, the default. |

Returns a list, each an object with `id` (a string), `domain` (a string), `url` (a string), `shortLink` (a string), `title?` (a string), `archived` (a boolean), `clicks` (a number), `createdAt` (a string).

### `links.get`

`GET /links/info` · [docs](https://dub.co/docs/api-reference/links/retrieve.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `domain` | query | a string | no | For d.to/github, d.to. |
| `key` | query | a string | no | For d.to/github, github. |
| `linkId` | query | a string | no |  |
| `externalId` | query | a string | no | The link's id in your own system. |

Give every argument of at least one set: `domain` and `key`; or `linkId`; or `externalId`.

Returns an object with `id` (a string), `domain` (a string), `url` (a string), `shortLink` (a string), `title?` (a string), `archived` (a boolean), `clicks` (a number), `createdAt` (a string), or null when it is not found.

### `links.create`

`POST /links` · [docs](https://dub.co/docs/api-reference/links/create.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `url` | body | a string | yes | The destination URL. |
| `domain` | body | a string | no | The workspace's primary domain (else dub.sh) when left out. |
| `key` | body | a string | no | The slug; a random 7-character one when left out. |
| `title` | body | a string | no | The link preview title, used when Custom Link Previews are on. |

Returns an object with `id` (a string), `domain` (a string), `url` (a string), `shortLink` (a string), `title?` (a string), `archived` (a boolean), `clicks` (a number), `createdAt` (a string).

## Webhook

HMAC-SHA256 of the raw body, hex, in the `dub-signature` header.
Each delivery is deduped on `id`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/dub` once `webhooks: { secrets: { dub: secret } }` holds the secret.
