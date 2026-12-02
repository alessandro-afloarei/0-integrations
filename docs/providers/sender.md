# Sender.net

Generated from [`src/catalogue/sender.ts`](../../src/catalogue/sender.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://api.sender.net/authentication/>
- Id: `sender`, imported from `0-integrations/catalogue/sender`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.sender.net/v2`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API access token | the person, secret |  |  | Create it in Sender under Settings, API access tokens. A token has full access to your account. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.groups.list(…)`

`GET /groups` · [docs](<https://api.sender.net/groups/list-all/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page. |

Yields each record: an object with `id` (a string), `title?` (a string), `recipient_count?` (an integer), `active_subscribers?` (an integer), `created?` (a string), `modified?` (a string).

Paged (`page`), read with `for await`.

### `api.subscribers.list(…)`

`GET /subscribers` · [docs](<https://api.sender.net/subscribers/list-all/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page. |

Yields each record: an object with `id` (a string), `email?` (a string), `firstname?` (a string), `lastname?` (a string), `phone?` (a string), `created?` (a string), `status?` (an object with `email?` (a string), `temail?` (a string)), `subscriber_tags?` (a list, each an object with `id?` (a string), `title?` (a string)).

Paged (`page`), read with `for await`.

### `api.subscribers.get(…)`

`GET /subscribers/{subscriber}` · [docs](<https://api.sender.net/subscribers/get-one/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `subscriber` | path | a string | yes | The subscriber's email address, phone number or ID. |

Returns an object with `data` (an object with `id` (a string), `email?` (a string), `firstname?` (a string), `lastname?` (a string), `phone?` (a string), `created?` (a string), `status?` (an object with `email?` (a string), `temail?` (a string)), `subscriber_tags?` (a list, each an object with `id?` (a string), `title?` (a string))), or `null` when it is not found.

### `api.subscribers.create(…)`

`POST /subscribers` · [docs](<https://api.sender.net/subscribers/add-subscriber/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | a string | yes |  |
| `firstname` | body | a string | no |  |
| `lastname` | body | a string | no |  |
| `groups` | body | a list, each a string | no | The ids of the groups to add the subscriber to. |
| `trigger_automation` | body | a boolean | no | true by default, which activates an automation; false activates none. |

Returns an object with `data` (an object with `id` (a string), `email?` (a string), `firstname?` (a string), `lastname?` (a string), `phone?` (a string), `created?` (a string), `status?` (an object with `email?` (a string), `temail?` (a string)), `subscriber_tags?` (a list, each an object with `id?` (a string), `title?` (a string))).

### `api.subscribers.update(…)`

`PATCH /subscribers/{subscriber}` · [docs](<https://api.sender.net/subscribers/update-subscriber/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `subscriber` | path | a string | yes | The subscriber's email address, phone number or ID. |
| `firstname` | body | a string | no |  |
| `lastname` | body | a string | no |  |
| `groups` | body | a list, each a string | no | The group ids assigned to the subscriber. |
| `subscriber_status` | body | a string, one of `ACTIVE`, `UNSUBSCRIBED` | no | No page says whether ACTIVE subscribes again a person who unsubscribed. The page also takes BOUNCED and SPAM\_REPORTED, which the entry does not offer. |
| `trigger_automation` | body | a boolean | no | true by default, which activates an automation; false activates none. |

Returns the answer as the provider sends it, or `null` when it is empty.

### `api.campaigns.list(…)`

`GET /campaigns` · [docs](<https://api.sender.net/campaigns/get-all/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page. |

Yields each record: an object with `id` (a string), `title?` (a string), `subject?` (a string), `status?` (a string), `schedule_time?` (a string), `sent_time?` (a string), `created?` (a string), `modified?` (a string).

Paged (`page`), read with `for await`.

### `api.campaigns.get(…)`

`GET /campaigns/{id}` · [docs](<https://api.sender.net/campaigns/get-one/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `title?` (a string), `subject?` (a string), `status?` (a string), `schedule_time?` (a string), `sent_time?` (a string), `created?` (a string), `modified?` (a string)), or `null` when it is not found.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-sender-hmac-sha256` header.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/sender`.
