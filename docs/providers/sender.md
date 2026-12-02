# Sender.net

Generated from [`src/catalogue/sender.ts`](../../src/catalogue/sender.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `sender`, imported from `0-integrations/catalogue/sender`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://api.sender.net/authentication/
- Base URL: `https://api.sender.net/v2`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API access token | the person, secret |  |  | Create it in Sender under Settings, API access tokens. A token has full access to your account. |

```ts
import { sender } from '0-integrations/catalogue/sender';

// In integrations({ ... }):
entries: [sender],

// The person's form posts { secret: { apiToken } } to https://app.example.com/api/integrations/connect/sender.
const api = await app.open(sender, connectionId, owner);
const answer = await api?.groups.list();
```

## Operations

A key ending in `?` may be missing or null.

### `groups.list`

`GET /groups` · [docs](https://api.sender.net/groups/list-all/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page. |

Returns an object with `data` (a list, each an object with `id` (a string), `title?` (a string), `recipient_count?` (an integer), `active_subscribers?` (an integer), `created?` (a string), `modified?` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `subscribers.list`

`GET /subscribers` · [docs](https://api.sender.net/subscribers/list-all/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page. |

Returns an object with `data` (a list, each an object with `id` (a string), `email?` (a string), `firstname?` (a string), `lastname?` (a string), `phone?` (a string), `created?` (a string), `status?` (an object with `email?` (a string), `temail?` (a string)), `subscriber_tags?` (a list, each an object with `id?` (a string), `title?` (a string))).

Paged (`page`): a walk reads the records at `data`.

### `subscribers.get`

`GET /subscribers/{subscriber}` · [docs](https://api.sender.net/subscribers/get-one/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `subscriber` | path | a string | yes | The subscriber's email address, phone number or ID. |

Returns an object with `data` (an object with `id` (a string), `email?` (a string), `firstname?` (a string), `lastname?` (a string), `phone?` (a string), `created?` (a string), `status?` (an object with `email?` (a string), `temail?` (a string)), `subscriber_tags?` (a list, each an object with `id?` (a string), `title?` (a string))), or null when it is not found.

### `subscribers.create`

`POST /subscribers` · [docs](https://api.sender.net/subscribers/add-subscriber/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | a string | yes |  |
| `firstname` | body | a string | no |  |
| `lastname` | body | a string | no |  |
| `groups` | body | a list, each a string | no | The ids of the groups to add the subscriber to. |
| `trigger_automation` | body | a boolean | no | true by default, which activates an automation; false activates none. |

Returns an object with `data` (an object with `id` (a string), `email?` (a string), `firstname?` (a string), `lastname?` (a string), `phone?` (a string), `created?` (a string), `status?` (an object with `email?` (a string), `temail?` (a string)), `subscriber_tags?` (a list, each an object with `id?` (a string), `title?` (a string))).

### `subscribers.update`

`PATCH /subscribers/{subscriber}` · [docs](https://api.sender.net/subscribers/update-subscriber/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `subscriber` | path | a string | yes | The subscriber's email address, phone number or ID. |
| `firstname` | body | a string | no |  |
| `lastname` | body | a string | no |  |
| `groups` | body | a list, each a string | no | The group ids assigned to the subscriber. |
| `subscriber_status` | body | a string, one of `ACTIVE`, `UNSUBSCRIBED` | no | No page says whether ACTIVE subscribes again a person who unsubscribed. The page also takes BOUNCED and SPAM_REPORTED, which the entry does not offer. |
| `trigger_automation` | body | a boolean | no | true by default, which activates an automation; false activates none. |

Returns the answer as the provider sends it: the entry declares no shape.

### `campaigns.list`

`GET /campaigns` · [docs](https://api.sender.net/campaigns/get-all/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | How many records a page. |

Returns an object with `data` (a list, each an object with `id` (a string), `title?` (a string), `subject?` (a string), `status?` (a string), `schedule_time?` (a string), `sent_time?` (a string), `created?` (a string), `modified?` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `campaigns.get`

`GET /campaigns/{id}` · [docs](https://api.sender.net/campaigns/get-one/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `title?` (a string), `subject?` (a string), `status?` (a string), `schedule_time?` (a string), `sent_time?` (a string), `created?` (a string), `modified?` (a string)), or null when it is not found.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-sender-hmac-sha256` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/sender` once `webhooks: { secrets: { sender: secret } }` holds the secret.
