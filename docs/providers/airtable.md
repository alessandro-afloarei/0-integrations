# Airtable

Generated from [`src/catalogue/airtable.ts`](../../src/catalogue/airtable.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `airtable`, imported from `0-integrations/catalogue/airtable`
- Categories: tasks
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://airtable.com/developers/web/api/authentication.md
- Base URL: `https://api.airtable.com/v0`

## Sign-in

### OAuth 2

The person consents at `https://airtable.com/oauth2/v1/authorize`; the code is exchanged at `https://airtable.com/oauth2/v1/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Personal access token | the person, secret |  |  | For an integration of your own, never a third-party service: an app for other people connects with the OAuth 2 sign-in, as Airtable requires. Give it the data.records:read, data.records:write, schema.bases:read and user.email:read scopes and add the bases it works on; writing needs editor access. |

- Scopes asked: `data.records:read`, `data.records:write`, `schema.bases:read`, `user.email:read`.
- Refresh: a grant with a refresh token is refreshed at `https://airtable.com/oauth2/v1/token`.
- Revoke: none declared.

```ts
import { airtable } from '0-integrations/catalogue/airtable';

// In integrations({ ... }):
entries: [airtable],
oauth: { airtable: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/airtable; the person starts with a form posted to https://app.example.com/api/integrations/connect/airtable.
const api = await app.open(airtable, connectionId, owner);
const answer = await api?.records.list({ baseId: …, tableIdOrName: … });
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Personal access token | the person, secret |  |  | For an integration of your own, never a third-party service: an app for other people connects with the OAuth 2 sign-in, as Airtable requires. Give it the data.records:read, data.records:write, schema.bases:read and user.email:read scopes and add the bases it works on; writing needs editor access. |

```ts
import { airtable } from '0-integrations/catalogue/airtable';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(airtable, 'key')],

// The person's form posts { secret: { accessToken } } to https://app.example.com/api/integrations/connect/airtable.
const api = await app.open(airtable, connectionId, owner);
const answer = await api?.records.list({ baseId: …, tableIdOrName: … });
```

## Operations

A key ending in `?` may be missing or null.

### `records.list`

`GET /{baseId}/{tableIdOrName}` · [docs](https://airtable.com/developers/web/api/list-records.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `baseId` | path | a string | yes |  |
| `tableIdOrName` | path | a string | yes |  |
| `pageSize` | query | a number | no |  |

Returns an object with `records` (a list, each an object with `id` (a string), `createdTime` (a string), `fields` (any JSON value)).

Paged (`cursor`): a walk reads the records at `records`.

### `records.get`

`GET /{baseId}/{tableIdOrName}/{recordId}` · [docs](https://airtable.com/developers/web/api/get-record.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `baseId` | path | a string | yes |  |
| `tableIdOrName` | path | a string | yes |  |
| `recordId` | path | a string | yes |  |

Returns an object with `id` (a string), `createdTime` (a string), `fields` (any JSON value), or null when it is not found.

### `records.create`

`POST /{baseId}/{tableIdOrName}` · [docs](https://airtable.com/developers/web/api/create-records.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `baseId` | path | a string | yes |  |
| `tableIdOrName` | path | a string | yes |  |
| `fields` | body | any JSON value | yes |  |

Returns an object with `id` (a string), `createdTime` (a string), `fields` (any JSON value).

### `records.update`

`PATCH /{baseId}/{tableIdOrName}/{recordId}` · [docs](https://airtable.com/developers/web/api/update-record.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `baseId` | path | a string | yes |  |
| `tableIdOrName` | path | a string | yes |  |
| `recordId` | path | a string | yes |  |
| `fields` | body | any JSON value | yes |  |

Returns an object with `id` (a string), `createdTime` (a string), `fields` (any JSON value).

### `bases.list`

`GET /meta/bases` · [docs](https://airtable.com/developers/web/api/list-bases.md)

Returns an object with `bases` (a list, each an object with `id` (a string), `name` (a string), `permissionLevel` (a string)).

Paged (`cursor`): a walk reads the records at `bases`.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-airtable-content-mac` header after `hmac-sha256=`; the key is the secret's base64 decoding.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/airtable` once `webhooks: { secrets: { airtable: secret } }` holds the secret.
