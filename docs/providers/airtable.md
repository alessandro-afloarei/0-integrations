# Airtable

Generated from [`src/catalogue/airtable.ts`](../../src/catalogue/airtable.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://airtable.com/developers/web/api/authentication.md>
- Id: `airtable`, imported from `0-integrations/catalogue/airtable`
- Categories: tasks
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.airtable.com/v0`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.airtable` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://airtable.com/oauth2/v1/authorize`; the code is exchanged at `https://airtable.com/oauth2/v1/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/airtable`.
- Scopes asked: `data.records:read`, `data.records:write`, `schema.bases:read`, `user.email:read`.
- Refresh: a grant with a refresh token is refreshed at `https://airtable.com/oauth2/v1/token`.
- Revoke: none declared.

### Key

Offered in place of the first sign-in by `signInWith(airtable, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Personal access token | the person, secret |  |  | For an integration of your own, never a third-party service: an app for other people connects with the OAuth 2 sign-in, as Airtable requires. Give it the data.records:read, data.records:write, schema.bases:read and user.email:read scopes and add the bases it works on; writing needs editor access. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.records.list(…)`

`GET /{baseId}/{tableIdOrName}` · [docs](<https://airtable.com/developers/web/api/list-records.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `baseId` | path | a string | yes |  |
| `tableIdOrName` | path | a string | yes |  |
| `pageSize` | query | a number | no |  |

Yields each record: an object with `id` (a string), `createdTime` (a string), `fields` (any JSON value).

Paged (`cursor`), read with `for await`.

### `api.records.get(…)`

`GET /{baseId}/{tableIdOrName}/{recordId}` · [docs](<https://airtable.com/developers/web/api/get-record.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `baseId` | path | a string | yes |  |
| `tableIdOrName` | path | a string | yes |  |
| `recordId` | path | a string | yes |  |

Returns an object with `id` (a string), `createdTime` (a string), `fields` (any JSON value), or `null` when it is not found.

### `api.records.create(…)`

`POST /{baseId}/{tableIdOrName}` · [docs](<https://airtable.com/developers/web/api/create-records.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `baseId` | path | a string | yes |  |
| `tableIdOrName` | path | a string | yes |  |
| `fields` | body | any JSON value | yes |  |

Returns an object with `id` (a string), `createdTime` (a string), `fields` (any JSON value).

### `api.records.update(…)`

`PATCH /{baseId}/{tableIdOrName}/{recordId}` · [docs](<https://airtable.com/developers/web/api/update-record.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `baseId` | path | a string | yes |  |
| `tableIdOrName` | path | a string | yes |  |
| `recordId` | path | a string | yes |  |
| `fields` | body | any JSON value | yes |  |

Returns an object with `id` (a string), `createdTime` (a string), `fields` (any JSON value).

### `api.bases.list(…)`

`GET /meta/bases` · [docs](<https://airtable.com/developers/web/api/list-bases.md>)

Yields each record: an object with `id` (a string), `name` (a string), `permissionLevel` (a string).

Paged (`cursor`), read with `for await`.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-airtable-content-mac` header after `hmac-sha256=`; the key is the secret's base64 decoding.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/airtable`.
