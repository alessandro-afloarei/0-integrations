# MailerLite

Generated from [`src/catalogue/mailerlite.ts`](../../src/catalogue/mailerlite.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `mailerlite`, imported from `0-integrations/catalogue/mailerlite`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.mailerlite.com/getting-started
- Base URL: `https://connect.mailerlite.com/api`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | Generate it in MailerLite under Integrations, MailerLite API. A key is bound to the user who created it and stops working if that user is removed. |

```ts
import { mailerlite } from '0-integrations/catalogue/mailerlite';

// In integrations({ ... }):
entries: [mailerlite],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/mailerlite.
const api = await app.open(mailerlite, connectionId, owner);
const answer = await api?.groups.list();
```

## Operations

A key ending in `?` may be missing or null.

### `groups.list`

`GET /groups` · [docs](https://developers.mailerlite.com/api/groups#list-all-groups)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter[name]` | query | a string | no |  |
| `limit` | query | an integer | no | 1000 by default, the most groups an account can have. |

Returns an object with `data` (a list, each an object with `id` (a string), `name?` (a string), `active_count?` (an integer), `created_at?` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `subscribers.list`

`GET /subscribers` · [docs](https://developers.mailerlite.com/api/subscribers#list-all-subscribers)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter[status]` | query | a string | no | One or several of active, unsubscribed, unconfirmed, bounced and junk, separated by commas. |
| `filter[group]` | query | a string | no | A group id or name. |
| `limit` | query | an integer | no | 25 by default, at most 1000. |

Returns an object with `data` (a list, each an object with `id` (a string), `email?` (a string), `status?` (a string), `source?` (a string), `subscribed_at?` (a string), `created_at?` (a string), `updated_at?` (a string), `fields?` (any JSON value)).

Paged (`cursor`): a walk reads the records at `data`.

### `subscribers.get`

`GET /subscribers/{id}` · [docs](https://developers.mailerlite.com/api/subscribers#fetch-a-subscriber)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes | A subscriber id or an email address. |

Returns an object with `data` (an object with `id` (a string), `email?` (a string), `status?` (a string), `source?` (a string), `subscribed_at?` (a string), `created_at?` (a string), `updated_at?` (a string), `fields?` (any JSON value)), or null when it is not found.

### `subscribers.create`

`POST /subscribers` · [docs](https://developers.mailerlite.com/api/subscribers#createupsert-subscriber)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | a string | yes |  |
| `fields` | body | any JSON value | no | Custom field values keyed by each field's key. |
| `groups` | body | a list, each a string | no | Group ids to add the subscriber to; none is removed. |
| `status` | body | a string, one of `active`, `unsubscribed`, `unconfirmed`, `bounced` | no | New subscribers default to active, or unconfirmed with double opt-in; junk is not offered. For an existing unsubscribed, bounced or junk subscriber the request fails with 422 if status is left out; active is ignored and any other status is applied (resubscribe, which reactivates them, is not declared; subscribers.update changes their other fields). |

Returns an object with `data` (an object with `id` (a string), `email?` (a string), `status?` (a string), `source?` (a string), `subscribed_at?` (a string), `created_at?` (a string), `updated_at?` (a string), `fields?` (any JSON value)).

### `subscribers.update`

`PUT /subscribers/{id}` · [docs](https://developers.mailerlite.com/api/subscribers#update-a-subscriber)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `email` | body | a string | no |  |
| `fields` | body | any JSON value | no | Custom field values keyed by each field's key. |
| `groups` | body | a list, each a string | no | The complete set of group ids: the subscriber leaves any group not listed. |
| `status` | body | a string, one of `active`, `unsubscribed`, `bounced` | no | unconfirmed and junk are not offered. Setting active on an unsubscribed, bounced or junk subscriber is ignored. |

Returns an object with `data` (an object with `id` (a string), `email?` (a string), `status?` (a string), `source?` (a string), `subscribed_at?` (a string), `created_at?` (a string), `updated_at?` (a string), `fields?` (any JSON value)).

### `campaigns.list`

`GET /campaigns` · [docs](https://developers.mailerlite.com/api/campaigns#campaign-list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter[status]` | query | a string, one of `sent`, `draft`, `ready` | no | Without it every status is returned (unless another filter is set, which then returns ready ones). |
| `limit` | query | an integer | no | 25 by default, at most 100. |

Returns an object with `data` (a list, each an object with `id` (a string), `name?` (a string), `type?` (a string), `status?` (a string), `created_at?` (a string), `updated_at?` (a string), `scheduled_for?` (a string), `finished_at?` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `campaigns.get`

`GET /campaigns/{campaign_id}` · [docs](https://developers.mailerlite.com/api/campaigns#get-a-campaign)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `campaign_id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `name?` (a string), `type?` (a string), `status?` (a string), `created_at?` (a string), `updated_at?` (a string), `scheduled_for?` (a string), `finished_at?` (a string)), or null when it is not found.

### `campaigns.create`

`POST /campaigns` · [docs](https://developers.mailerlite.com/api/campaigns#create-a-campaign)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | a string | yes |  |
| `type` | body | `regular` | yes | A single email; the A/B, resend and multivariate types need settings this entry does not declare. |
| `emails` | body | a list, each an object with `subject` (a string), `from_name` (a string), `from` (a string), `reply_to?` (a string), `content?` (a string) | yes | One email; from must already be verified on MailerLite. |
| `groups` | body | a list, each a string | no |  |
| `segments` | body | a list, each a string | no | Segment ids, used instead of groups when both are given. |

Returns an object with `data` (an object with `id` (a string), `name?` (a string), `type?` (a string), `status?` (a string), `created_at?` (a string), `updated_at?` (a string), `scheduled_for?` (a string), `finished_at?` (a string)).

## Webhook

HMAC-SHA256 of the raw body, hex, in the `signature` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/mailerlite` once `webhooks: { secrets: { mailerlite: secret } }` holds the secret.
