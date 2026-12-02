# Outline

Generated from [`src/catalogue/outline.ts`](../../src/catalogue/outline.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `outline`, imported from `0-integrations/catalogue/outline`
- Categories: docs
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://www.getoutline.com/developers#description/oauth-20
- Base URL: `https://app.getoutline.com/api`

## Sign-in

### OAuth 2

The person consents at `https://app.getoutline.com/oauth/authorize`; the code is exchanged at `https://app.getoutline.com/oauth/token`.

- Scopes asked: `read`, `write`.
- Refresh: a grant with a refresh token is refreshed at `https://app.getoutline.com/oauth/token`.
- Revoke: RFC 7009 at `https://app.getoutline.com/oauth/revoke`, the refresh token.

```ts
import { outline } from '0-integrations/catalogue/outline';

// In integrations({ ... }):
entries: [outline],
oauth: { outline: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/outline; the person starts with a form posted to https://app.example.com/api/integrations/connect/outline.
const api = await app.open(outline, connectionId, owner);
const answer = await api?.documents.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Outline host | the person | `app.getoutline.com` |  | app.getoutline.com, or the host name of your own Outline, without https://, with its port if it is not 443 (wiki.example.com:8443). A server on plain HTTP, or with a certificate that is not publicly trusted, cannot connect. |
| `apiKey` | API key | the person, secret |  |  | Create it under Settings, then API & Apps. If you limit its scopes, give it this space-separated list of endpoints: auth.info documents.list documents.info documents.create documents.update collections.list. |

```ts
import { outline } from '0-integrations/catalogue/outline';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(outline, 'key')],

// The person's form posts { secret: { apiKey }, values: { host } } to https://app.example.com/api/integrations/connect/outline.
const api = await app.open(outline, connectionId, owner);
const answer = await api?.documents.list();
```

## Operations

A key ending in `?` may be missing or null.

### `documents.list`

`POST /documents.list` · [docs](https://www.getoutline.com/developers#tag/documents/POST/documents.list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filters` | body | a list, each any JSON value | no |  |
| `limit` | body | a number | no |  |

Returns an object with `data` (a list, each an object with `id` (a string), `title?` (a string), `collectionId?` (a string), `parentDocumentId?` (a string), `path?` (a string), `createdAt?` (a string), `updatedAt?` (a string)), `pagination?` (an object with `offset?` (a number), `limit?` (a number), `nextPath?` (a string)).

Paged (`offset`): a walk reads the records at `data`.

### `documents.get`

`POST /documents.info` · [docs](https://www.getoutline.com/developers#tag/documents/POST/documents.info)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | body | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `title?` (a string), `collectionId?` (a string), `parentDocumentId?` (a string), `path?` (a string), `createdAt?` (a string), `updatedAt?` (a string)), or null when it is not found.

### `documents.create`

`POST /documents.create` · [docs](https://www.getoutline.com/developers#tag/documents/POST/documents.create)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `title` | body | a string | no |  |
| `text` | body | a string | no |  |
| `collectionId` | body | a string, or null | no |  |
| `publish` | body | a boolean | no |  |
| `parentDocumentId` | body | a string, or null | no |  |

Returns an object with `data` (an object with `id` (a string), `title?` (a string), `collectionId?` (a string), `parentDocumentId?` (a string), `path?` (a string), `createdAt?` (a string), `updatedAt?` (a string)).

### `documents.update`

`POST /documents.update` · [docs](https://www.getoutline.com/developers#tag/documents/POST/documents.update)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | body | a string | yes |  |
| `title` | body | a string | no |  |
| `text` | body | a string | no |  |
| `collectionId` | body | a string, or null | no |  |
| `publish` | body | a boolean | no |  |

Returns an object with `data` (an object with `id` (a string), `title?` (a string), `collectionId?` (a string), `parentDocumentId?` (a string), `path?` (a string), `createdAt?` (a string), `updatedAt?` (a string)).

### `collections.list`

`POST /collections.list` · [docs](https://www.getoutline.com/developers#tag/collections/POST/collections.list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | body | a number | no |  |

Returns an object with `data` (a list, each an object with `id` (a string), `name?` (a string), `url?` (a string), `createdAt?` (a string), `updatedAt?` (a string)), `pagination?` (an object with `offset?` (a number), `limit?` (a number), `nextPath?` (a string)).

Paged (`offset`): a walk reads the records at `data`.
