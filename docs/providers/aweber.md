# AWeber

Generated from [`src/catalogue/aweber.ts`](../../src/catalogue/aweber.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://api.aweber.com/#tag/Authentication-Overview>
- Import: `import { aweber } from '0-integrations/catalogue/aweber'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.aweber.com/1.0/accounts/{accountId}`
- Base `api`: `https://api.aweber.com/1.0`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.aweber` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://auth.aweber.com/oauth2/authorize`; the code is exchanged at `https://auth.aweber.com/oauth2/token`; the access token is sent as a Bearer token in `authorization`.

- `{accountId}`: kept at sign-in from the account lookup's answer at `entries.0.id`.

- Redirect URI: `<baseUrl>/callback/aweber`.
- Scopes: `account.read`, `list.read`, `subscriber.read`, `subscriber.write`, `email.read`.
- Refresh: `https://auth.aweber.com/oauth2/token`.
- Revoke: RFC 7009 at `https://auth.aweber.com/oauth2/revoke`, sending refresh token, else access token.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.lists.list(…)`

`GET /lists` · [docs](<https://api.aweber.com/#tag/Lists>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ws.size` | query | `integer` | no | Entries a page, 100 by default. |

Yields `{ id: integer; name?: string; unique_list_id?: string; total_subscribers?: integer; total_subscribed_subscribers?: integer }`.

Paged (`nextUrl`), read with `for await`.

### `api.subscribers.list(…)`

`GET /lists/{listId}/subscribers` · [docs](<https://api.aweber.com/#tag/Subscribers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `listId` | path | `integer` | yes |  |
| `ws.size` | query | `integer` | no | Entries a page, 100 by default. |
| `sort_order` | query | `string` (`asc`, `desc`) | no | By the order the subscribers were added to the list; asc by default. |

Yields `{ id: integer; email?: string; name?: string; status?: string; is_verified?: boolean; subscribed_at?: string; unsubscribed_at?: string; tags?: string[] }`.

Paged (`nextUrl`), read with `for await`.

### `api.subscribers.get(…)`

`GET /lists/{listId}/subscribers/{subscriberId}` · [docs](<https://api.aweber.com/#tag/Subscribers>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `listId` | path | `integer` | yes |
| `subscriberId` | path | `integer` | yes |

Returns `{ id: integer; email?: string; name?: string; status?: string; is_verified?: boolean; subscribed_at?: string; unsubscribed_at?: string; tags?: string[] }` (or `null` on 404).

### `api.subscribers.create(…)`

`POST /lists/{listId}/subscribers` · [docs](<https://api.aweber.com/#tag/Subscribers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `listId` | path | `integer` | yes |  |
| `email` | body | `string` | yes |  |
| `name` | body | `string` | no |  |
| `misc_notes` | body | `string` | no |  |
| `last_followup_message_number_sent` | body | `integer` | no | The follow-up last sent: 0 (the default) sends the 1st (autoresponse) follow-up, and on an existing subscriber (update\_existing) restarts its follow-ups; 1001 sends no follow-ups. |
| `update_existing` | body | `string` (`true`, `false`) | no | true updates a subscriber already on the list (tags appended, its status unchanged) instead of answering 400. |

Returns provider response as-is (or `null` when empty).

### `api.subscribers.update(…)`

`PATCH /lists/{listId}/subscribers/{subscriberId}` · [docs](<https://api.aweber.com/#tag/Subscribers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `listId` | path | `integer` | yes |  |
| `subscriberId` | path | `integer` | yes |  |
| `name` | body | `string` | no |  |
| `email` | body | `string` | no |  |
| `misc_notes` | body | `string` | no |  |
| `status` | body | `string` (`subscribed`, `unsubscribed`) | no | The page lists both as writable ("you cannot set a subscriber's status to unconfirmed"); no page says what subscribed does for a person who unsubscribed. |

Returns `{ id: integer; email?: string; name?: string; status?: string; is_verified?: boolean; subscribed_at?: string; unsubscribed_at?: string; tags?: string[] }`.

### `api.broadcasts.list(…)`

`GET /lists/{listId}/broadcasts` · [docs](<https://api.aweber.com/#tag/Broadcasts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `listId` | path | `integer` | yes |  |
| `status` | query | `string` (`draft`, `scheduled`, `sent`) | yes | draft returns only broadcast drafts made through the API. |
| `ws.size` | query | `integer` | no | Entries a page, 100 by default. |

Yields `{ broadcast_id: integer; uuid?: string; subject?: string; status?: string; scheduled_for?: string; sent_at?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.broadcasts.get(…)`

`GET /lists/{listId}/broadcasts/{broadcastId}` · [docs](<https://api.aweber.com/#tag/Broadcasts>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `listId` | path | `integer` | yes |
| `broadcastId` | path | `integer` | yes |

Returns `{ broadcast_id: integer; uuid?: string; subject?: string; status?: string; scheduled_for?: string; sent_at?: string }` (or `null` on 404).
