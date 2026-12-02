# AWeber

Generated from [`src/catalogue/aweber.ts`](../../src/catalogue/aweber.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://api.aweber.com/#tag/Authentication-Overview>
- Id: `aweber`, imported from `0-integrations/catalogue/aweber`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.aweber.com/1.0/accounts/{accountId}`
- The `api` base: `https://api.aweber.com/1.0`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.aweber` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://auth.aweber.com/oauth2/authorize`; the code is exchanged at `https://auth.aweber.com/oauth2/token`; the access token is sent on every call as a Bearer token in `authorization`.

- `{accountId}`: kept at sign-in from the account lookup's answer at `entries.0.id`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/aweber`.
- Scopes asked: `account.read`, `list.read`, `subscriber.read`, `subscriber.write`, `email.read`.
- Refresh: a grant with a refresh token is refreshed at `https://auth.aweber.com/oauth2/token`.
- Revoke: RFC 7009 at `https://auth.aweber.com/oauth2/revoke`, sending the refresh token, else the access token.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.lists.list(…)`

`GET /lists` · [docs](<https://api.aweber.com/#tag/Lists>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ws.size` | query | an integer | no | Entries a page, 100 by default. |

Yields each record: an object with `id` (an integer), `name?` (a string), `unique_list_id?` (a string), `total_subscribers?` (an integer), `total_subscribed_subscribers?` (an integer).

Paged (`nextUrl`), read with `for await`.

### `api.subscribers.list(…)`

`GET /lists/{listId}/subscribers` · [docs](<https://api.aweber.com/#tag/Subscribers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `listId` | path | an integer | yes |  |
| `ws.size` | query | an integer | no | Entries a page, 100 by default. |
| `sort_order` | query | a string, one of `asc`, `desc` | no | By the order the subscribers were added to the list; asc by default. |

Yields each record: an object with `id` (an integer), `email?` (a string), `name?` (a string), `status?` (a string), `is_verified?` (a boolean), `subscribed_at?` (a string), `unsubscribed_at?` (a string), `tags?` (a list, each a string).

Paged (`nextUrl`), read with `for await`.

### `api.subscribers.get(…)`

`GET /lists/{listId}/subscribers/{subscriberId}` · [docs](<https://api.aweber.com/#tag/Subscribers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `listId` | path | an integer | yes |  |
| `subscriberId` | path | an integer | yes |  |

Returns an object with `id` (an integer), `email?` (a string), `name?` (a string), `status?` (a string), `is_verified?` (a boolean), `subscribed_at?` (a string), `unsubscribed_at?` (a string), `tags?` (a list, each a string), or `null` when it is not found.

### `api.subscribers.create(…)`

`POST /lists/{listId}/subscribers` · [docs](<https://api.aweber.com/#tag/Subscribers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `listId` | path | an integer | yes |  |
| `email` | body | a string | yes |  |
| `name` | body | a string | no |  |
| `misc_notes` | body | a string | no |  |
| `last_followup_message_number_sent` | body | an integer | no | The follow-up last sent: 0 (the default) sends the 1st (autoresponse) follow-up, and on an existing subscriber (update\_existing) restarts its follow-ups; 1001 sends no follow-ups. |
| `update_existing` | body | a string, one of `true`, `false` | no | true updates a subscriber already on the list (tags appended, its status unchanged) instead of answering 400. |

Returns the answer as the provider sends it, or `null` when it is empty.

### `api.subscribers.update(…)`

`PATCH /lists/{listId}/subscribers/{subscriberId}` · [docs](<https://api.aweber.com/#tag/Subscribers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `listId` | path | an integer | yes |  |
| `subscriberId` | path | an integer | yes |  |
| `name` | body | a string | no |  |
| `email` | body | a string | no |  |
| `misc_notes` | body | a string | no |  |
| `status` | body | a string, one of `subscribed`, `unsubscribed` | no | The page lists both as writable ("you cannot set a subscriber's status to unconfirmed"); no page says what subscribed does for a person who unsubscribed. |

Returns an object with `id` (an integer), `email?` (a string), `name?` (a string), `status?` (a string), `is_verified?` (a boolean), `subscribed_at?` (a string), `unsubscribed_at?` (a string), `tags?` (a list, each a string).

### `api.broadcasts.list(…)`

`GET /lists/{listId}/broadcasts` · [docs](<https://api.aweber.com/#tag/Broadcasts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `listId` | path | an integer | yes |  |
| `status` | query | a string, one of `draft`, `scheduled`, `sent` | yes | draft returns only broadcast drafts made through the API. |
| `ws.size` | query | an integer | no | Entries a page, 100 by default. |

Yields each record: an object with `broadcast_id` (an integer), `uuid?` (a string), `subject?` (a string), `status?` (a string), `scheduled_for?` (a string), `sent_at?` (a string).

Paged (`nextUrl`), read with `for await`.

### `api.broadcasts.get(…)`

`GET /lists/{listId}/broadcasts/{broadcastId}` · [docs](<https://api.aweber.com/#tag/Broadcasts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `listId` | path | an integer | yes |  |
| `broadcastId` | path | an integer | yes |  |

Returns an object with `broadcast_id` (an integer), `uuid?` (a string), `subject?` (a string), `status?` (a string), `scheduled_for?` (a string), `sent_at?` (a string), or `null` when it is not found.
