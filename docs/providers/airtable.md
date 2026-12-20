# Airtable

Generated from [`src/catalogue/airtable.ts`](../../src/catalogue/airtable.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://airtable.com/developers/web/api/authentication.md>
- Import: `import { airtable } from '0-integrations/catalogue/airtable'`
- Categories: tasks
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.airtable.com/v0`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.airtable` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://airtable.com/oauth2/v1/authorize`; the code is exchanged at `https://airtable.com/oauth2/v1/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/airtable`.
- Scopes: `data.records:read`, `data.records:write`, `schema.bases:read`, `user.email:read`.
- Refresh: `https://airtable.com/oauth2/v1/token`.
- Revoke: none declared.

### Key

Use `signInWith(airtable, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accessToken` | Personal access token | the user, secret | For an integration of your own, never a third-party service: an app for other people connects with the OAuth 2 sign-in, as Airtable requires. Give it the data.records:read, data.records:write, schema.bases:read and user.email:read scopes and add the bases it works on; writing needs editor access. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.records.list(…)`

`GET /{baseId}/{tableIdOrName}` · [docs](<https://airtable.com/developers/web/api/list-records.md>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `baseId` | path | `string` | yes |
| `tableIdOrName` | path | `string` | yes |
| `pageSize` | query | `number` | no |

Yields `{ id: string; createdTime: string; fields: unknown }`.

Paged (`cursor`), read with `for await`.

### `api.records.get(…)`

`GET /{baseId}/{tableIdOrName}/{recordId}` · [docs](<https://airtable.com/developers/web/api/get-record.md>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `baseId` | path | `string` | yes |
| `tableIdOrName` | path | `string` | yes |
| `recordId` | path | `string` | yes |

Returns `{ id: string; createdTime: string; fields: unknown }` (or `null` on 404).

### `api.records.create(…)`

`POST /{baseId}/{tableIdOrName}` · [docs](<https://airtable.com/developers/web/api/create-records.md>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `baseId` | path | `string` | yes |
| `tableIdOrName` | path | `string` | yes |
| `fields` | body | `unknown` | yes |

Returns `{ id: string; createdTime: string; fields: unknown }`.

### `api.records.update(…)`

`PATCH /{baseId}/{tableIdOrName}/{recordId}` · [docs](<https://airtable.com/developers/web/api/update-record.md>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `baseId` | path | `string` | yes |
| `tableIdOrName` | path | `string` | yes |
| `recordId` | path | `string` | yes |
| `fields` | body | `unknown` | yes |

Returns `{ id: string; createdTime: string; fields: unknown }`.

### `api.bases.list(…)`

`GET /meta/bases` · [docs](<https://airtable.com/developers/web/api/list-bases.md>)

Yields `{ id: string; name: string; permissionLevel: string }`.

Paged (`cursor`), read with `for await`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-airtable-content-mac` after `hmac-sha256=` (secret base64-decoded).

Webhook endpoint: `<baseUrl>/webhooks/airtable`.
