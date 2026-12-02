# Spendesk

Generated from [`src/catalogue/spendesk.ts`](../../src/catalogue/spendesk.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `spendesk`, imported from `0-integrations/catalogue/spendesk`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.spendesk.com/reference/how-to-authenticate
- Base URL: `https://public-api.spendesk.com`

## Sign-in

### OAuth 2

The person consents at `https://public-api.spendesk.com/v1/oauth2/authorize`; the code is exchanged at `https://public-api.spendesk.com/v1/oauth2/token/create`.

- Scopes asked: `wallet-summary:read`, `user:read`, `supplier:read`.
- Refresh: a grant with a refresh token is refreshed at `https://public-api.spendesk.com/v1/oauth2/token/create`.
- Revoke: none declared.

```ts
import { spendesk } from '0-integrations/catalogue/spendesk';

// In integrations({ ... }):
entries: [spendesk],
oauth: { spendesk: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/spendesk; the person starts with a form posted to https://app.example.com/api/integrations/connect/spendesk.
const api = await app.open(spendesk, connectionId, owner);
const answer = await api?.users.list();
```

### Token

What the person enters is posted to `https://public-api.spendesk.com/v1/auth/token` for a short-lived token, asked again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `clientId` | Client ID | the person |  |  |  |
| `clientSecret` | Client secret | the person, secret |  |  | For your own company: an API key from Settings, Integrations, Manage API access (an Account Owner or Admin), with the wallet-summary:read, user:read and supplier:read scopes. An integration used by many Spendesk customers is an OAuth 2 app instead. |

```ts
import { spendesk } from '0-integrations/catalogue/spendesk';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(spendesk, 'token')],

// The person's form posts { secret: { clientSecret }, values: { clientId } } to https://app.example.com/api/integrations/connect/spendesk.
const api = await app.open(spendesk, connectionId, owner);
const answer = await api?.users.list();
```

## Operations

A key ending in `?` may be missing or null.

### `users.list`

`GET /v1/users` · [docs](https://developer.spendesk.com/reference/v1-get-users)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | an integer | no | Records per page: 30 by default, at most 30. |
| `status` | query | a string, one of `active`, `archived`, `pending` | no |  |

Returns an object with `data` (a list, each an object with `id` (a string), `companyId` (a string), `firstName` (a string), `lastName` (a string), `email` (a string), `status` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `suppliers.list`

`GET /v1/suppliers` · [docs](https://developer.spendesk.com/reference/v1-get-suppliers)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | an integer | no | Records per page: 30 by default, at most 30. |
| `search` | query | a string | no | Free-text supplier search, for example by name. |

Returns an object with `data` (a list, each an object with `id` (a string), `name` (a string), `legalName?` (a string), `registrationNo?` (a string), `vatNo?` (a string), `isArchived` (a boolean), `createdAt` (a string), `updatedAt` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `suppliers.get`

`GET /v1/suppliers/{id}` · [docs](https://developer.spendesk.com/reference/v1-get-supplier-by-id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `name` (a string), `legalName?` (a string), `registrationNo?` (a string), `vatNo?` (a string), `isArchived` (a boolean), `createdAt` (a string), `updatedAt` (a string), or null when it is not found.
