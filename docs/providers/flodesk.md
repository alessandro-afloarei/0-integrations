# Flodesk

Generated from [`src/catalogue/flodesk.ts`](../../src/catalogue/flodesk.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.flodesk.com/#section/Authentication>
- Import: `import { flodesk } from '0-integrations/catalogue/flodesk'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.flodesk.com/v1`
- Base `oauth2`: `https://api.flodesk.com/oauth2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.flodesk` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://api.flodesk.com/oauth2/authorize`; the code is exchanged at `https://api.flodesk.com/oauth2/token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “Flodesk issues this app's client once it accepts the app as a partner integration. Approving gives the app full access to all API resources of your Flodesk account (its one scope, all).”

- Redirect URI: `<baseUrl>/callback/flodesk`.
- Scopes: none.
- Refresh: `https://api.flodesk.com/oauth2/token`.
- Revoke: none declared.

### Key

Use `signInWith(flodesk, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call by HTTP Basic, user `{apiKey}` and an empty password; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | For your own Flodesk account: Flodesk requires OAuth 2 of a partner integration that other members authorize. Create it under My Account, Integrations, API keys, on a paid plan; it is shown once and grants full access to your Flodesk account. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.segments.list(…)`

`GET /segments` · [docs](<https://developers.flodesk.com/#tag/segment/operation/listSegments>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | 20 by default, at most 100. |

Yields `{ id: string; name?: string; segment_type?: string; total_active_subscribers?: integer; color?: string; created_at?: string }`.

Paged (`page`), read with `for await`.

### `api.subscribers.list(…)`

`GET /subscribers` · [docs](<https://developers.flodesk.com/#tag/subscriber/operation/listSubscribers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | 20 by default, at most 100. |
| `status` | query | `string` (`active`, `unsubscribed`, `unconfirmed`, `bounced`, `complained`, `cleaned`, `archived`) | no |  |
| `segment_id` | query | `string` | no | Only subscribers added to this segment. |

Yields `{ id: string; email?: string; status?: string; first_name?: string; last_name?: string; source?: string; segments?: { id?: string; name?: string }[]; created_at?: string }`.

Paged (`page`), read with `for await`.

### `api.subscribers.get(…)`

`GET /subscribers/{id_or_email}` · [docs](<https://developers.flodesk.com/#tag/subscriber/operation/retrieveSubscriber>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id_or_email` | path | `string` | yes | The subscriber's id or email address. |

Returns `{ id: string; email?: string; status?: string; first_name?: string; last_name?: string; source?: string; segments?: { id?: string; name?: string }[]; created_at?: string }` (or `null` on 404).

### `api.subscribers.create(…)`

`POST /subscribers` · [docs](<https://developers.flodesk.com/#tag/subscriber/operation/createOrUpdateSubscriber>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | `string` | no |  |
| `id` | body | `string` | no |  |
| `first_name` | body | `string` | no |  |
| `last_name` | body | `string` | no |  |
| `custom_fields` | body | `unknown` | no | Text values keyed by each custom field's key. |
| `double_optin` | body | `false` | no | Fixed to false: "Whether or not to require the subscriber to confirm subscription via email". |

Require at least one set: `email`; or `id`.

Returns `{ id: string; email?: string; status?: string; first_name?: string; last_name?: string; source?: string; segments?: { id?: string; name?: string }[]; created_at?: string }`.
