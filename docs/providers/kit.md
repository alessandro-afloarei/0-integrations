# Kit

Generated from [`src/catalogue/kit.ts`](../../src/catalogue/kit.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.kit.com/api-reference/authentication>
- Import: `import { kit } from '0-integrations/catalogue/kit'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.kit.com/v4`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.kit` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://api.kit.com/v4/oauth/authorize`; the code is exchanged at `https://api.kit.com/v4/oauth/token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “Your Kit plan must be one that can install apps.”

- Redirect URI: `<baseUrl>/callback/kit`.
- Scopes: none.
- Refresh: `https://api.kit.com/v4/oauth/token`.
- Revoke: client-authenticated `POST https://api.kit.com/v4/oauth/revoke` with access token (`{clientId}` is the OAuth client id).

### Key

Use `signInWith(kit, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call in the `x-kit-api-key` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | V4 API key | the user, secret | For your own Kit account, from the Developer tab of your account settings: Kit supports no app that relies on API keys, and an app for other creators connects with the OAuth 2 sign-in. The account's plan must be eligible for the API. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.tags.list(…)`

`GET /tags` · [docs](<https://developers.kit.com/api-reference/tags/list-tags>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | 500 by default, at most 1000. |

Yields `{ id: integer; name: string; created_at: string }`.

Paged (`cursor`), read with `for await`.

### `api.subscribers.list(…)`

`GET /subscribers` · [docs](<https://developers.kit.com/api-reference/subscribers/list-subscribers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email_address` | query | `string` | no |  |
| `status` | query | `string` (`active`, `inactive`, `bounced`, `complained`, `cancelled`, `all`) | no | active by default. |
| `per_page` | query | `integer` | no | 500 by default, at most 1000. |

Yields `{ id: integer; first_name?: string; email_address: string; state: string; created_at: string; fields?: unknown }`.

Paged (`cursor`), read with `for await`.

### `api.subscribers.get(…)`

`GET /subscribers/{id}` · [docs](<https://developers.kit.com/api-reference/subscribers/get-a-subscriber>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `integer` | yes |

Returns `{ subscriber: { id: integer; first_name?: string; email_address: string; state: string; created_at: string; fields?: unknown } }` (or `null` on 404).

### `api.subscribers.create(…)`

`POST /subscribers` · [docs](<https://developers.kit.com/api-reference/subscribers/create-a-subscriber>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email_address` | body | `string` | yes |  |
| `first_name` | body | `string` | no |  |
| `fields` | body | `unknown` | no | Custom field values keyed by each custom field's key. |
| `state` | body | `string` (`active`, `inactive`, `cancelled`, `bounced`) | no | The state a new subscriber is created in, active by default; complained is not offered. An existing subscriber's state is not changed: "Updating the subscriber state with this endpoint is not supported". |

Returns `{ subscriber: { id: integer; first_name?: string; email_address: string; state: string; created_at: string; fields?: unknown } }`.

### `api.subscribers.update(…)`

`PUT /subscribers/{id}` · [docs](<https://developers.kit.com/api-reference/subscribers/update-a-subscriber>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `integer` | yes |  |
| `email_address` | body | `string` | yes |  |
| `first_name` | body | `string` | no |  |
| `fields` | body | `unknown` | no | Custom field values keyed by each custom field's key. |

Returns `{ subscriber: { id: integer; first_name?: string; email_address: string; state: string; created_at: string; fields?: unknown } }`.

### `api.broadcasts.list(…)`

`GET /broadcasts` · [docs](<https://developers.kit.com/api-reference/broadcasts/list-broadcasts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | `string` (`draft`, `scheduled`, `sending`, `completed`, `aborted`) | no |  |
| `per_page` | query | `integer` | no | 500 by default, at most 1000. |

Yields `{ id: integer; subject?: string; public?: boolean; published_at?: string; send_at?: string; public_url?: string; created_at?: string; status?: string }`.

Paged (`cursor`), read with `for await`.

### `api.broadcasts.get(…)`

`GET /broadcasts/{id}` · [docs](<https://developers.kit.com/api-reference/broadcasts/get-a-broadcast>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `integer` | yes |

Returns `{ broadcast: { id: integer; subject?: string; public?: boolean; published_at?: string; send_at?: string; public_url?: string; created_at?: string; status?: string } }` (or `null` on 404).

## Webhook

HMAC-SHA256 of `{timestamp}.{body}` (hex) in `x-kit-signature`, any `v1` piece.
Timestamp in `t` piece (checked for age).
Deduped on body `id` (per item in `events`); events without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/kit`.
