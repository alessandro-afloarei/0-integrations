# OneLogin

Generated from [`src/catalogue/onelogin.ts`](../../src/catalogue/onelogin.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.onelogin.com/api-docs/2/oauth20-tokens/generate-tokens-2>
- Id: `onelogin`, imported from `0-integrations/catalogue/onelogin`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{subdomain}.onelogin.com/api/2`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Token

What the person enters is posted to `https://{subdomain}.onelogin.com/auth/oauth2/v2/token` for a short-lived token, sent on every call as a Bearer token in `authorization` and asked for again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `subdomain` | OneLogin subdomain | the person |  |  | The first part of your OneLogin address, before .onelogin.com. |
| `clientId` | Client ID | the person |  |  | An API credential pair's client ID, made by an account owner or administrator under Developers \> API Credentials. |
| `clientSecret` | Client secret | the person, secret |  |  | The pair's client secret. Give the pair the Read All scope: the groups list asks for it (Read Users reads users only). |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.users.list(…)`

`GET /users` · [docs](<https://developers.onelogin.com/api-docs/2/users/list-users>)

Yields each record: an object with `id` (an integer), `email?` (a string), `username?` (a string), `firstname?` (a string), `lastname?` (a string), `status?` (an integer), `group_id?` (an integer), `updated_at?` (a string).

Paged (`linkHeader`), read with `for await`.

### `api.users.get(…)`

`GET /users/{id}` · [docs](<https://developers.onelogin.com/api-docs/2/users/get-user>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `email?` (a string), `username?` (a string), `firstname?` (a string), `lastname?` (a string), `status?` (an integer), `group_id?` (an integer), `updated_at?` (a string), or `null` when it is not found.

### `api.groups.list(…)`

`GET /groups` · [docs](<https://developers.onelogin.com/api-docs/2/groups/list-groups>)

Yields each record: an object with `id` (an integer), `name?` (a string), `policy_id?` (an integer), `total_users?` (an integer).

Paged (`linkHeader`), read with `for await`.
