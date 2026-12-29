# Close

Generated from [`src/catalogue/close.ts`](../../src/catalogue/close.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.close.com/api/overview/oauth-authentication>
- Import: `import { close } from '0-integrations/catalogue/close'`
- Categories: crm
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Typed module: [`0-integrations/close`](../modules/close.md)
- Base URL: `https://api.close.com/api/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.close` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://app.close.com/oauth2/authorize/`; the code is exchanged at `https://api.close.com/oauth2/token/`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/close`.
- Scopes: `all.full_access`.
- Refresh: `https://api.close.com/oauth2/token/`.
- Revoke: RFC 7009 at `https://api.close.com/oauth2/revoke/`, sending refresh token.

### Key

Use `signInWith(close, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call by HTTP Basic, user `{apiKey}` and an empty password; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | For your own Close organization: under Settings, then Developer, then API Keys, with the access level "Read, write, and delete". An app for other people connects with the OAuth 2 sign-in. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.contacts.list(…)`

`GET /contact/` · [docs](<https://developer.close.com/api/resources/contacts/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `lead_id` | query | `string` | no | Only this lead's contacts; required without the "View All Leads" permission. |
| `_limit` | query | `integer` | no | Results per page: 100 by default; the maximum varies by resource. |

Yields `{ id: string; display_name: string; name?: string; title?: string; lead_id?: string; emails?: { email: string; type?: string }[]; date_created: string; date_updated: string }`.

Paged (`offset`), read with `for await`.

### `api.contacts.get(…)`

`GET /contact/{id}/` · [docs](<https://developer.close.com/api/resources/contacts/get>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; display_name: string; name?: string; title?: string; lead_id?: string; emails?: { email: string; type?: string }[]; date_created: string; date_updated: string }` (or `null` on 404).

### `api.contacts.create(…)`

`POST /contact/` · [docs](<https://developer.close.com/api/resources/contacts/create>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | `string` | no |  |
| `title` | body | `string` | no |  |
| `emails` | body | `{ email: string; type?: string }[]` | no |  |
| `lead_id` | body | `string` | no | Without it, a new lead is created for the contact. |

Returns `{ id: string; display_name: string; name?: string; title?: string; lead_id?: string; emails?: { email: string; type?: string }[]; date_created: string; date_updated: string }`.

### `api.contacts.update(…)`

`PUT /contact/{id}/` · [docs](<https://developer.close.com/api/resources/contacts/update>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |
| `name` | body | `string` | no |
| `title` | body | `string` | no |
| `emails` | body | `{ email: string; type?: string }[]` | no |

Returns `{ id: string; display_name: string; name?: string; title?: string; lead_id?: string; emails?: { email: string; type?: string }[]; date_created: string; date_updated: string }`.

### `api.contacts.search(…)`

`POST /data/search/` · [docs](<https://developer.close.com/api/resources/advanced-filtering/search>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | body | `unknown` | yes | An `and` query holding { "type": "object\_type", "object\_type": "contact" } and the filters. Cursors expire after 30 seconds. |
| `_fields` | body | `unknown` | no | Fields per object type, such as { "contact": \["id", "display\_name", "emails"\] }; else only `id`. |
| `_limit` | body | `integer` | no | Results per page: 10 by default, at most 200. |

Yields `{ id: string; display_name?: string; name?: string; title?: string; lead_id?: string; emails?: { email: string; type?: string }[]; date_created?: string; date_updated?: string }`.

Paged (`cursor`), read with `for await`.

### `api.leads.list(…)`

`GET /lead/` · [docs](<https://developer.close.com/api/resources/leads/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `_limit` | query | `integer` | no | Results per page: 100 by default; the maximum varies by resource. |

Yields `{ id: string; name?: string; display_name?: string; status_label?: string; html_url: string; url?: string; date_created: string; date_updated: string }`.

Paged (`offset`), read with `for await`.

### `api.opportunities.list(…)`

`GET /opportunity/` · [docs](<https://developer.close.com/api/resources/opportunities/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `lead_id` | query | `string` | no |  |
| `_limit` | query | `integer` | no | Results per page: 100 by default; the maximum varies by resource. |

Yields `{ id: string; lead_id: string; status_id: string; status_type?: string; value?: integer; user_id: string; date_created: string; date_updated: string }`.

Paged (`offset`), read with `for await`.

## Webhook

HMAC-SHA256 of `{timestamp}{body}` (hex) in `close-sig-hash` (secret hex-decoded).
Timestamp in `close-sig-timestamp` (signed, age unchecked).

Webhook endpoint: `<baseUrl>/webhooks/close`.
