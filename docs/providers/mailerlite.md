# MailerLite

Generated from [`src/catalogue/mailerlite.ts`](../../src/catalogue/mailerlite.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.mailerlite.com/getting-started>
- Import: `import { mailerlite } from '0-integrations/catalogue/mailerlite'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://connect.mailerlite.com/api`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | Generate it in MailerLite under Integrations, MailerLite API. A key is bound to the user who created it and stops working if that user is removed. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.groups.list(…)`

`GET /groups` · [docs](<https://developers.mailerlite.com/api/groups#list-all-groups>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter[name]` | query | `string` | no |  |
| `limit` | query | `integer` | no | 1000 by default, the most groups an account can have. |

Yields `{ id: string; name?: string; active_count?: integer; created_at?: string }`.

Paged (`page`), read with `for await`.

### `api.subscribers.list(…)`

`GET /subscribers` · [docs](<https://developers.mailerlite.com/api/subscribers#list-all-subscribers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter[status]` | query | `string` | no | One or several of active, unsubscribed, unconfirmed, bounced and junk, separated by commas. |
| `filter[group]` | query | `string` | no | A group id or name. |
| `limit` | query | `integer` | no | 25 by default, at most 1000. |

Yields `{ id: string; email?: string; status?: string; source?: string; subscribed_at?: string; created_at?: string; updated_at?: string; fields?: unknown }`.

Paged (`cursor`), read with `for await`.

### `api.subscribers.get(…)`

`GET /subscribers/{id}` · [docs](<https://developers.mailerlite.com/api/subscribers#fetch-a-subscriber>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes | A subscriber id or an email address. |

Returns `{ data: { id: string; email?: string; status?: string; source?: string; subscribed_at?: string; created_at?: string; updated_at?: string; fields?: unknown } }` (or `null` on 404).

### `api.subscribers.create(…)`

`POST /subscribers` · [docs](<https://developers.mailerlite.com/api/subscribers#createupsert-subscriber>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | `string` | yes |  |
| `fields` | body | `unknown` | no | Custom field values keyed by each field's key. |
| `groups` | body | `string[]` | no | Group ids to add the subscriber to; none is removed. |
| `status` | body | `string` (`active`, `unsubscribed`, `unconfirmed`, `bounced`) | no | New subscribers default to active, or unconfirmed with double opt-in; junk is not offered. For an existing unsubscribed, bounced or junk subscriber the request fails with 422 if status is left out; active is ignored and any other status is applied (resubscribe, which reactivates them, is not declared; subscribers.update changes their other fields). |

Returns `{ data: { id: string; email?: string; status?: string; source?: string; subscribed_at?: string; created_at?: string; updated_at?: string; fields?: unknown } }`.

### `api.subscribers.update(…)`

`PUT /subscribers/{id}` · [docs](<https://developers.mailerlite.com/api/subscribers#update-a-subscriber>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes |  |
| `email` | body | `string` | no |  |
| `fields` | body | `unknown` | no | Custom field values keyed by each field's key. |
| `groups` | body | `string[]` | no | The complete set of group ids: the subscriber leaves any group not listed. |
| `status` | body | `string` (`active`, `unsubscribed`, `bounced`) | no | unconfirmed and junk are not offered. Setting active on an unsubscribed, bounced or junk subscriber is ignored. |

Returns `{ data: { id: string; email?: string; status?: string; source?: string; subscribed_at?: string; created_at?: string; updated_at?: string; fields?: unknown } }`.

### `api.campaigns.list(…)`

`GET /campaigns` · [docs](<https://developers.mailerlite.com/api/campaigns#campaign-list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter[status]` | query | `string` (`sent`, `draft`, `ready`) | no | Without it every status is returned (unless another filter is set, which then returns ready ones). |
| `limit` | query | `integer` | no | 25 by default, at most 100. |

Yields `{ id: string; name?: string; type?: string; status?: string; created_at?: string; updated_at?: string; scheduled_for?: string; finished_at?: string }`.

Paged (`page`), read with `for await`.

### `api.campaigns.get(…)`

`GET /campaigns/{campaign_id}` · [docs](<https://developers.mailerlite.com/api/campaigns#get-a-campaign>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `campaign_id` | path | `string` | yes |

Returns `{ data: { id: string; name?: string; type?: string; status?: string; created_at?: string; updated_at?: string; scheduled_for?: string; finished_at?: string } }` (or `null` on 404).

### `api.campaigns.create(…)`

`POST /campaigns` · [docs](<https://developers.mailerlite.com/api/campaigns#create-a-campaign>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | `string` | yes |  |
| `type` | body | `"regular"` | yes | A single email; the A/B, resend and multivariate types need settings this entry does not declare. |
| `emails` | body | `{ subject: string; from_name: string; from: string; reply_to?: string; content?: string }[]` | yes | One email; from must already be verified on MailerLite. |
| `groups` | body | `string[]` | no |  |
| `segments` | body | `string[]` | no | Segment ids, used instead of groups when both are given. |

Returns `{ data: { id: string; name?: string; type?: string; status?: string; created_at?: string; updated_at?: string; scheduled_for?: string; finished_at?: string } }`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `signature`.

Webhook endpoint: `<baseUrl>/webhooks/mailerlite`.
