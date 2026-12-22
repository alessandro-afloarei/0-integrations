# Sender.net

Generated from [`src/catalogue/sender.ts`](../../src/catalogue/sender.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://api.sender.net/authentication/>
- Import: `import { sender } from '0-integrations/catalogue/sender'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.sender.net/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiToken` | API access token | the user, secret | Create it in Sender under Settings, API access tokens. A token has full access to your account. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.groups.list(…)`

`GET /groups` · [docs](<https://api.sender.net/groups/list-all/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | How many records a page. |

Yields `{ id: string; title?: string; recipient_count?: integer; active_subscribers?: integer; created?: string; modified?: string }`.

Paged (`page`), read with `for await`.

### `api.subscribers.list(…)`

`GET /subscribers` · [docs](<https://api.sender.net/subscribers/list-all/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | How many records a page. |

Yields `{ id: string; email?: string; firstname?: string; lastname?: string; phone?: string; created?: string; status?: { email?: string; temail?: string }; subscriber_tags?: { id?: string; title?: string }[] }`.

Paged (`page`), read with `for await`.

### `api.subscribers.get(…)`

`GET /subscribers/{subscriber}` · [docs](<https://api.sender.net/subscribers/get-one/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `subscriber` | path | `string` | yes | The subscriber's email address, phone number or ID. |

Returns `{ data: { id: string; email?: string; firstname?: string; lastname?: string; phone?: string; created?: string; status?: { email?: string; temail?: string }; subscriber_tags?: { id?: string; title?: string }[] } }` (or `null` on 404).

### `api.subscribers.create(…)`

`POST /subscribers` · [docs](<https://api.sender.net/subscribers/add-subscriber/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | `string` | yes |  |
| `firstname` | body | `string` | no |  |
| `lastname` | body | `string` | no |  |
| `groups` | body | `string[]` | no | The ids of the groups to add the subscriber to. |
| `trigger_automation` | body | `boolean` | no | true by default, which activates an automation; false activates none. |

Returns `{ data: { id: string; email?: string; firstname?: string; lastname?: string; phone?: string; created?: string; status?: { email?: string; temail?: string }; subscriber_tags?: { id?: string; title?: string }[] } }`.

### `api.subscribers.update(…)`

`PATCH /subscribers/{subscriber}` · [docs](<https://api.sender.net/subscribers/update-subscriber/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `subscriber` | path | `string` | yes | The subscriber's email address, phone number or ID. |
| `firstname` | body | `string` | no |  |
| `lastname` | body | `string` | no |  |
| `groups` | body | `string[]` | no | The group ids assigned to the subscriber. |
| `subscriber_status` | body | `string` (`ACTIVE`, `UNSUBSCRIBED`) | no | No page says whether ACTIVE subscribes again a person who unsubscribed. The page also takes BOUNCED and SPAM\_REPORTED, which the entry does not offer. |
| `trigger_automation` | body | `boolean` | no | true by default, which activates an automation; false activates none. |

Returns provider response as-is (or `null` when empty).

### `api.campaigns.list(…)`

`GET /campaigns` · [docs](<https://api.sender.net/campaigns/get-all/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | How many records a page. |

Yields `{ id: string; title?: string; subject?: string; status?: string; schedule_time?: string; sent_time?: string; created?: string; modified?: string }`.

Paged (`page`), read with `for await`.

### `api.campaigns.get(…)`

`GET /campaigns/{id}` · [docs](<https://api.sender.net/campaigns/get-one/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ data: { id: string; title?: string; subject?: string; status?: string; schedule_time?: string; sent_time?: string; created?: string; modified?: string } }` (or `null` on 404).

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-sender-hmac-sha256`.

Webhook endpoint: `<baseUrl>/webhooks/sender`.
