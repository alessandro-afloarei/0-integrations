# EmailOctopus

Generated from [`src/catalogue/emailoctopus.ts`](../../src/catalogue/emailoctopus.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://emailoctopus.com/api-documentation/v2>
- Import: `import { emailoctopus } from '0-integrations/catalogue/emailoctopus'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.emailoctopus.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | Generate it in your account settings, API keys. A key made before API v2 (labelled legacy) must be replaced. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.lists.list(…)`

`GET /lists` · [docs](<https://emailoctopus.com/api-documentation/v2#tag/List/operation/api_lists_get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | At most 100 results per page. |

Yields `{ id: string; name: string; double_opt_in?: boolean; created_at?: string; last_updated_at?: string }`.

Paged (`cursor`), read with `for await`.

### `api.contacts.list(…)`

`GET /lists/{list_id}/contacts` · [docs](<https://emailoctopus.com/api-documentation/v2#tag/Contact/operation/api_lists_list_idcontacts_get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `list_id` | path | `string` | yes |  |
| `status` | query | `string` (`subscribed`, `unsubscribed`, `pending`) | no |  |
| `tag` | query | `string` | no |  |
| `limit` | query | `integer` | no | At most 100 results per page. |

Yields `{ id: string; email_address: string; status?: string; tags?: string[]; fields?: unknown; created_at?: string; last_updated_at?: string }`.

Paged (`cursor`), read with `for await`.

### `api.contacts.get(…)`

`GET /lists/{list_id}/contacts/{contact_id}` · [docs](<https://emailoctopus.com/api-documentation/v2#tag/Contact/operation/api_lists_list_idcontacts_contact_id_get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `list_id` | path | `string` | yes |  |
| `contact_id` | path | `string` | yes | The contact's id, or the MD5 hash of the lowercase email address. |

Returns `{ id: string; email_address: string; status?: string; tags?: string[]; fields?: unknown; created_at?: string; last_updated_at?: string }` (or `null` on 404).

### `api.contacts.create(…)`

`POST /lists/{list_id}/contacts` · [docs](<https://emailoctopus.com/api-documentation/v2#tag/Contact/operation/api_lists_list_idcontacts_post>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `list_id` | path | `string` | yes |  |
| `email_address` | body | `string` | yes |  |
| `fields` | body | `unknown` | no | Field values keyed by each field's tag. |
| `tags` | body | `string[]` | no |  |
| `status` | body | `string` (`pending`, `subscribed`, `unsubscribed`) | no | No page says whether a status skips the double opt-in email, or whether subscribed re-subscribes a person who unsubscribed. |

Returns `{ id: string; email_address: string; status?: string; tags?: string[]; fields?: unknown; created_at?: string; last_updated_at?: string }`.

### `api.contacts.update(…)`

`PUT /lists/{list_id}/contacts/{contact_id}` · [docs](<https://emailoctopus.com/api-documentation/v2#tag/Contact/operation/api_lists_list_idcontacts_contact_id_put>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `list_id` | path | `string` | yes |  |
| `contact_id` | path | `string` | yes | The contact's id, or the MD5 hash of the lowercase email address. |
| `email_address` | body | `string` | no |  |
| `fields` | body | `unknown` | no | Field values keyed by each field's tag. |
| `tags` | body | `unknown` | no | Tag names as keys: true adds the tag, false removes it. |
| `status` | body | `string` (`pending`, `subscribed`, `unsubscribed`) | no | No page says whether a status skips the double opt-in email, or whether subscribed re-subscribes a person who unsubscribed. |

Returns `{ id: string; email_address: string; status?: string; tags?: string[]; fields?: unknown; created_at?: string; last_updated_at?: string }`.

### `api.campaigns.list(…)`

`GET /campaigns` · [docs](<https://emailoctopus.com/api-documentation/v2#tag/Campaign/operation/api_campaigns_get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | At most 100 results per page. |

Yields `{ id: string; status?: string; name?: string; subject?: string; to?: string[]; from?: { name?: string; email_address?: string }; created_at?: string; sent_at?: string }`.

Paged (`cursor`), read with `for await`.

### `api.campaigns.get(…)`

`GET /campaigns/{campaign_id}` · [docs](<https://emailoctopus.com/api-documentation/v2#tag/Campaign/operation/api_campaigns_campaign_id_get>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `campaign_id` | path | `string` | yes |

Returns `{ id: string; status?: string; name?: string; subject?: string; to?: string[]; from?: { name?: string; email_address?: string }; created_at?: string; sent_at?: string }` (or `null` on 404).

## Webhook

HMAC-SHA256 of the raw body (hex) in `emailoctopus-signature` after `sha256=`.
Deduped on body `id` (per item in body); events without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/emailoctopus`.
