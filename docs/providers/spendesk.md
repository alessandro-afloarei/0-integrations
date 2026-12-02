# Spendesk

Generated from [`src/catalogue/spendesk.ts`](../../src/catalogue/spendesk.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.spendesk.com/reference/how-to-authenticate>
- Id: `spendesk`, imported from `0-integrations/catalogue/spendesk`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://public-api.spendesk.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.spendesk` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://public-api.spendesk.com/v1/oauth2/authorize`; the code is exchanged at `https://public-api.spendesk.com/v1/oauth2/token/create`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/spendesk`.
- Scopes asked: `wallet-summary:read`, `user:read`, `supplier:read`.
- Refresh: a grant with a refresh token is refreshed at `https://public-api.spendesk.com/v1/oauth2/token/create`.
- Revoke: none declared.

### Token

Offered in place of the first sign-in by `signInWith(spendesk, 'token')` in `entries`.

What the person enters is posted to `https://public-api.spendesk.com/v1/auth/token` for a short-lived token, sent on every call as a Bearer token in `authorization` and asked for again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `clientId` | Client ID | the person |  |  |  |
| `clientSecret` | Client secret | the person, secret |  |  | For your own company: an API key from Settings, Integrations, Manage API access (an Account Owner or Admin), with the wallet-summary:read, user:read and supplier:read scopes. An integration used by many Spendesk customers is an OAuth 2 app instead. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.users.list(…)`

`GET /v1/users` · [docs](<https://developer.spendesk.com/reference/v1-get-users>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | an integer | no | Records per page: 30 by default, at most 30. |
| `status` | query | a string, one of `active`, `archived`, `pending` | no |  |

Yields each record: an object with `id` (a string), `companyId` (a string), `firstName` (a string), `lastName` (a string), `email` (a string), `status` (a string).

Paged (`page`), read with `for await`.

### `api.suppliers.list(…)`

`GET /v1/suppliers` · [docs](<https://developer.spendesk.com/reference/v1-get-suppliers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | an integer | no | Records per page: 30 by default, at most 30. |
| `search` | query | a string | no | Free-text supplier search, for example by name. |

Yields each record: an object with `id` (a string), `name` (a string), `legalName?` (a string), `registrationNo?` (a string), `vatNo?` (a string), `isArchived` (a boolean), `createdAt` (a string), `updatedAt` (a string).

Paged (`page`), read with `for await`.

### `api.suppliers.get(…)`

`GET /v1/suppliers/{id}` · [docs](<https://developer.spendesk.com/reference/v1-get-supplier-by-id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `name` (a string), `legalName?` (a string), `registrationNo?` (a string), `vatNo?` (a string), `isArchived` (a boolean), `createdAt` (a string), `updatedAt` (a string), or `null` when it is not found.
