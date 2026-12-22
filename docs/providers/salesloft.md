# Salesloft

Generated from [`src/catalogue/salesloft.ts`](../../src/catalogue/salesloft.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.salesloft.com/docs/platform/api-basics/oauth-authentication/>
- Import: `import { salesloft } from '0-integrations/catalogue/salesloft'`
- Categories: sales
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.salesloft.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.salesloft` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://accounts.salesloft.com/oauth/authorize`; the code is exchanged at `https://accounts.salesloft.com/oauth/token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “Its cadence permission also lets it create and import cadences, activate draft ones, archive cadences in bulk, add many people to a cadence at once (its steps may email them) and record ongoing actions; its people permission also creates and changes person stages.”

- Redirect URI: `<baseUrl>/callback/salesloft`.
- Scopes: `people:read`, `people:write`, `cadences:read`, `cadences:write`.
- Refresh: `https://accounts.salesloft.com/oauth/token`.
- Revoke: none declared.

### Key

Use `signInWith(salesloft, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | For your own Salesloft account: Salesloft makes API keys for customers, and an app for other people connects with the OAuth 2 sign-in. Give the key the people:read, people:write, cadences:read and cadences:write scopes. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.cadences.list(…)`

`GET /v2/cadences` · [docs](<https://developers.salesloft.com/docs/api/cadences-index/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | 1 to 100, 25 by default. |

Yields `{ id: integer; name?: string; current_state?: string; archived?: boolean; owner?: { id?: integer }; created_at?: string; updated_at?: string }`.

Paged (`page`), read with `for await`.

### `api.people.list(…)`

`GET /v2/people` · [docs](<https://developers.salesloft.com/docs/api/people-index/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | 1 to 100, 25 by default. |

Yields `{ id: integer; display_name?: string; email_address?: string; account?: { id?: integer }; owner?: { id?: integer }; created_at?: string; updated_at?: string }`.

Paged (`page`), read with `for await`.

### `api.people.get(…)`

`GET /v2/people/{id}` · [docs](<https://developers.salesloft.com/docs/api/people-show/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ data: { id: integer; display_name?: string; email_address?: string; account?: { id?: integer }; owner?: { id?: integer }; created_at?: string; updated_at?: string } }` (or `null` on 404).

### `api.people.create(…)`

`POST /v2/people` · [docs](<https://developers.salesloft.com/docs/api/people-create/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `first_name` | body | `string` | no |
| `last_name` | body | `string` | no |
| `title` | body | `string` | no |
| `phone` | body | `string` | no |
| `account_id` | body | `integer` | no |
| `owner_id` | body | `integer` | no |
| `email_address` | body | `string` | no |

Require at least one set: `email_address`; or `phone`; or `last_name`.

Returns `{ data: { id: integer; display_name?: string; email_address?: string; account?: { id?: integer }; owner?: { id?: integer }; created_at?: string; updated_at?: string } }`.

### `api.people.update(…)`

`PUT /v2/people/{id}` · [docs](<https://developers.salesloft.com/docs/api/people-update/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |
| `email_address` | body | `string` | no |
| `first_name` | body | `string` | no |
| `last_name` | body | `string` | no |
| `title` | body | `string` | no |
| `phone` | body | `string` | no |
| `account_id` | body | `integer` | no |
| `owner_id` | body | `integer` | no |

Returns `{ data: { id: integer; display_name?: string; email_address?: string; account?: { id?: integer }; owner?: { id?: integer }; created_at?: string; updated_at?: string } }`.

### `api.cadenceMemberships.create(…)`

`POST /v2/cadence_memberships` · `multipart/form-data` · [docs](<https://developers.salesloft.com/docs/api/cadence-memberships-create/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `person_id` | query | `integer` | yes | A person the user can see. |
| `cadence_id` | query | `integer` | yes | A cadence the user can see. |

Returns `{ data: { id: integer; current_state?: string; person?: { id?: integer }; cadence?: { id?: integer }; added_at?: string; created_at?: string; updated_at?: string } }`.

## Webhook

HMAC-SHA1 of the raw body (hex) in `x-salesloft-signature`.

Webhook endpoint: `<baseUrl>/webhooks/salesloft`.
