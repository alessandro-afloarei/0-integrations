# Outline

Generated from [`src/catalogue/outline.ts`](../../src/catalogue/outline.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://www.getoutline.com/developers#description/oauth-20>
- Import: `import { outline } from '0-integrations/catalogue/outline'`
- Categories: docs
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://app.getoutline.com/api`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.outline` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://app.getoutline.com/oauth/authorize`; the code is exchanged at `https://app.getoutline.com/oauth/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/outline`.
- Scopes: `read`, `write`.
- Refresh: `https://app.getoutline.com/oauth/token`.
- Revoke: RFC 7009 at `https://app.getoutline.com/oauth/revoke`, sending refresh token, else access token.

### Key

Use `signInWith(outline, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

This sign-in calls `https://{host}/api`.

| Field | Title | Entered by | Default | Help |
|---|---|---|---|---|
| `host` | Outline host | the user | `app.getoutline.com` | app.getoutline.com, or the host name of your own Outline, without https://, with its port if it is not 443 (wiki.example.com:8443). A server on plain HTTP, or with a certificate that is not publicly trusted, cannot connect. |
| `apiKey` | API key | the user, secret |  | Create it under Settings, then API \& Apps. If you limit its scopes, give it this space-separated list of endpoints: auth.info documents.list documents.info documents.create documents.update collections.list. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.documents.list(…)`

`POST /documents.list` · [docs](<https://www.getoutline.com/developers#tag/documents/POST/documents.list>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `filters` | body | `unknown[]` | no |
| `limit` | body | `number` | no |

Yields `{ id: string; title?: string; collectionId?: string; parentDocumentId?: string; path?: string; createdAt?: string; updatedAt?: string }`.

Paged (`offset`), read with `for await`.

### `api.documents.get(…)`

`POST /documents.info` · [docs](<https://www.getoutline.com/developers#tag/documents/POST/documents.info>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | body | `string` | yes |

Returns `{ data: { id: string; title?: string; collectionId?: string; parentDocumentId?: string; path?: string; createdAt?: string; updatedAt?: string } }` (or `null` on 404).

### `api.documents.create(…)`

`POST /documents.create` · [docs](<https://www.getoutline.com/developers#tag/documents/POST/documents.create>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `title` | body | `string` | no |
| `text` | body | `string` | no |
| `collectionId` | body | `string` or `null` | no |
| `publish` | body | `boolean` | no |
| `parentDocumentId` | body | `string` or `null` | no |

Returns `{ data: { id: string; title?: string; collectionId?: string; parentDocumentId?: string; path?: string; createdAt?: string; updatedAt?: string } }`.

### `api.documents.update(…)`

`POST /documents.update` · [docs](<https://www.getoutline.com/developers#tag/documents/POST/documents.update>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | body | `string` | yes |
| `title` | body | `string` | no |
| `text` | body | `string` | no |
| `collectionId` | body | `string` or `null` | no |
| `publish` | body | `boolean` | no |

Returns `{ data: { id: string; title?: string; collectionId?: string; parentDocumentId?: string; path?: string; createdAt?: string; updatedAt?: string } }`.

### `api.collections.list(…)`

`POST /collections.list` · [docs](<https://www.getoutline.com/developers#tag/collections/POST/collections.list>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `limit` | body | `number` | no |

Yields `{ id: string; name?: string; url?: string; createdAt?: string; updatedAt?: string }`.

Paged (`offset`), read with `for await`.
