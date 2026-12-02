# Outline

Generated from [`src/catalogue/outline.ts`](../../src/catalogue/outline.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://www.getoutline.com/developers#description/oauth-20>
- Id: `outline`, imported from `0-integrations/catalogue/outline`
- Categories: docs
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://app.getoutline.com/api`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.outline` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://app.getoutline.com/oauth/authorize`; the code is exchanged at `https://app.getoutline.com/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/outline`.
- Scopes asked: `read`, `write`.
- Refresh: a grant with a refresh token is refreshed at `https://app.getoutline.com/oauth/token`.
- Revoke: RFC 7009 at `https://app.getoutline.com/oauth/revoke`, sending the refresh token, else the access token.

### Key

Offered in place of the first sign-in by `signInWith(outline, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

This sign-in calls `https://{host}/api`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Outline host | the person | `app.getoutline.com` |  | app.getoutline.com, or the host name of your own Outline, without https://, with its port if it is not 443 (wiki.example.com:8443). A server on plain HTTP, or with a certificate that is not publicly trusted, cannot connect. |
| `apiKey` | API key | the person, secret |  |  | Create it under Settings, then API \& Apps. If you limit its scopes, give it this space-separated list of endpoints: auth.info documents.list documents.info documents.create documents.update collections.list. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.documents.list(…)`

`POST /documents.list` · [docs](<https://www.getoutline.com/developers#tag/documents/POST/documents.list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filters` | body | a list, each any JSON value | no |  |
| `limit` | body | a number | no |  |

Yields each record: an object with `id` (a string), `title?` (a string), `collectionId?` (a string), `parentDocumentId?` (a string), `path?` (a string), `createdAt?` (a string), `updatedAt?` (a string).

Paged (`offset`), read with `for await`.

### `api.documents.get(…)`

`POST /documents.info` · [docs](<https://www.getoutline.com/developers#tag/documents/POST/documents.info>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | body | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `title?` (a string), `collectionId?` (a string), `parentDocumentId?` (a string), `path?` (a string), `createdAt?` (a string), `updatedAt?` (a string)), or `null` when it is not found.

### `api.documents.create(…)`

`POST /documents.create` · [docs](<https://www.getoutline.com/developers#tag/documents/POST/documents.create>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `title` | body | a string | no |  |
| `text` | body | a string | no |  |
| `collectionId` | body | a string, or null | no |  |
| `publish` | body | a boolean | no |  |
| `parentDocumentId` | body | a string, or null | no |  |

Returns an object with `data` (an object with `id` (a string), `title?` (a string), `collectionId?` (a string), `parentDocumentId?` (a string), `path?` (a string), `createdAt?` (a string), `updatedAt?` (a string)).

### `api.documents.update(…)`

`POST /documents.update` · [docs](<https://www.getoutline.com/developers#tag/documents/POST/documents.update>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | body | a string | yes |  |
| `title` | body | a string | no |  |
| `text` | body | a string | no |  |
| `collectionId` | body | a string, or null | no |  |
| `publish` | body | a boolean | no |  |

Returns an object with `data` (an object with `id` (a string), `title?` (a string), `collectionId?` (a string), `parentDocumentId?` (a string), `path?` (a string), `createdAt?` (a string), `updatedAt?` (a string)).

### `api.collections.list(…)`

`POST /collections.list` · [docs](<https://www.getoutline.com/developers#tag/collections/POST/collections.list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | body | a number | no |  |

Yields each record: an object with `id` (a string), `name?` (a string), `url?` (a string), `createdAt?` (a string), `updatedAt?` (a string).

Paged (`offset`), read with `for await`.
