# Omnisend

Generated from [`src/catalogue/omnisend.ts`](../../src/catalogue/omnisend.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `omnisend`, imported from `0-integrations/catalogue/omnisend`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://api-docs.omnisend.com/reference/authentication
- Base URL: `https://api.omnisend.com/api`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | From the API keys section of your Omnisend brand. Every key, token and integration of the brand shares its rate limit. |

```ts
import { omnisend } from '0-integrations/catalogue/omnisend';

// In integrations({ ... }):
entries: [omnisend],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/omnisend.
const api = await app.open(omnisend, connectionId, owner);
const answer = await api?.segments.list();
```

## Operations

A key ending in `?` may be missing or null.

### `segments.list`

`GET /segments` · [docs](https://api-docs.omnisend.com/reference/get_segments)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 50 by default, 1 to 250. |

Returns an object with `segments` (a list, each an object with `segmentID` (a string), `name?` (a string), `status?` (a string), `url?` (a string), `createdAt?` (a string), `updatedAt?` (a string)).

Paged (`cursor`): a walk reads the records at `segments`.

### `contacts.list`

`GET /contacts` · [docs](https://api-docs.omnisend.com/reference/get_contacts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 100 by default, 1 to 250. |
| `email` | query | a string | no |  |
| `segmentID` | query | a string | no |  |
| `status` | query | a string, one of `subscribed`, `unsubscribed`, `nonSubscribed` | no | Not with tag. |
| `tag` | query | a string | no | Not with status. |

Returns an object with `contacts` (a list, each an object with `id` (a string), `email?` (a string), `firstName?` (a string), `lastName?` (a string), `status?` (a string), `tags?` (a list, each a string), `createdAt?` (a string), `updatedAt?` (a string)).

Paged (`cursor`): a walk reads the records at `contacts`.

### `contacts.get`

`GET /contacts/{id}` · [docs](https://api-docs.omnisend.com/reference/get_contacts-id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `email?` (a string), `firstName?` (a string), `lastName?` (a string), `status?` (a string), `tags?` (a list, each a string), `createdAt?` (a string), `updatedAt?` (a string), or null when it is not found.

### `contacts.create`

`POST /contacts` · [docs](https://api-docs.omnisend.com/reference/post_contacts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `firstName` | body | a string | no |  |
| `lastName` | body | a string | no |  |
| `tags` | body | a list, each a string | no |  |
| `identifiers` | body | a list, each an object with `id` (a string), `type` (a string), `channels?` (an object with `email?` (an object with `status` (a string), `statusChangedAt?` (a string)), `sms?` (an object with `status` (a string), `statusChangedAt?` (a string))), `sendWelcomeMessage?` (a boolean) | no | Each an email or a phone (type email or phone; E.164 with its country code), its channel (email for an email, sms for a phone) subscribed, unsubscribed or nonSubscribed. The status with the latest status date is kept, and one dated earlier than the stored one is not applied; no page says more about setting subscribed on a contact who unsubscribed. sendWelcomeMessage false sends no welcome message for it (true by default, when the welcome workflow is on). |

Returns an object with `id` (a string), `email?` (a string), `firstName?` (a string), `lastName?` (a string), `status?` (a string), `tags?` (a list, each a string), `createdAt?` (a string), `updatedAt?` (a string).

### `contacts.update`

`PATCH /contacts/{id}` · [docs](https://api-docs.omnisend.com/reference/patch_contacts-id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `firstName` | body | a string | no |  |
| `lastName` | body | a string | no |  |
| `tags` | body | a list, each a string | no |  |
| `identifiers` | body | a list, each an object with `id` (a string), `type` (a string), `channels?` (an object with `email?` (an object with `status` (a string), `statusChangedAt?` (a string)), `sms?` (an object with `status` (a string), `statusChangedAt?` (a string))), `sendWelcomeMessage?` (a boolean) | no | Each an email or a phone (type email or phone; E.164 with its country code), its channel (email for an email, sms for a phone) subscribed, unsubscribed or nonSubscribed. The status with the latest status date is kept, and one dated earlier than the stored one is not applied; no page says more about setting subscribed on a contact who unsubscribed. sendWelcomeMessage false sends no welcome message for it (true by default, when the welcome workflow is on). |

Returns an object with `id` (a string), `email?` (a string), `firstName?` (a string), `lastName?` (a string), `status?` (a string), `tags?` (a list, each a string), `createdAt?` (a string), `updatedAt?` (a string).

### `campaigns.list`

`GET /campaigns` · [docs](https://api-docs.omnisend.com/reference/get_campaigns)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 100 by default, 1 to 250. |
| `view` | query | `summary` | no | summary leaves out each campaign's content and A/B test sections. |

Returns an object with `campaigns` (a list, each an object with `id` (a string), `name?` (a string), `status?` (a string), `channel?` (a string), `type?` (a string), `createdAt?` (a string), `updatedAt?` (a string)).

Paged (`cursor`): a walk reads the records at `campaigns`.

### `campaigns.get`

`GET /campaigns/{id}` · [docs](https://api-docs.omnisend.com/reference/get_campaigns-id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `name?` (a string), `status?` (a string), `channel?` (a string), `type?` (a string), `createdAt?` (a string), `updatedAt?` (a string), or null when it is not found.

### `events.create`

`POST /events` · [docs](https://api-docs.omnisend.com/reference/post_events)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `eventName` | body | a string | yes |  |
| `origin` | body | a string | yes | api for your own store; an app sets its own name. |
| `contact` | body | an object with `id?` (a string), `email?` (a string), `phone?` (a string) | yes | Created or updated from what is given here. |
| `properties` | body | any JSON value | no |  |
| `eventTime` | body | a string | no | ISO 8601; now by default. |
| `eventVersion` | body | a string | no | Only for a recommended event, its documented version; leave it out for a custom event. |
| `eventID` | body | a string | no | A UUID; with eventTime it dedupes historical events, not real-time ones. |

Give every argument of at least one set: `contact.id`; or `contact.email`; or `contact.phone`.

Returns the answer as the provider sends it: the entry declares no shape.
