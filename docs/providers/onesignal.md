# OneSignal

Generated from [`src/catalogue/onesignal.ts`](../../src/catalogue/onesignal.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `onesignal`, imported from `0-integrations/catalogue/onesignal`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://documentation.onesignal.com/docs/en/keys-and-ids
- Base URL: `https://api.onesignal.com/apps/{appId}`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `appId` | App ID | the person |  |  | Your OneSignal app's App ID, a public UUID, in Settings > Keys & IDs. |
| `apiKey` | App API key | the person, secret |  |  | An App API key of that app, from its Settings > Keys & IDs (it starts with os_v2_app_ and is shown once), not an Organization API key. |

```ts
import { onesignal } from '0-integrations/catalogue/onesignal';

// In integrations({ ... }):
entries: [onesignal],

// The person's form posts { secret: { apiKey }, values: { appId } } to https://app.example.com/api/integrations/connect/onesignal.
const api = await app.open(onesignal, connectionId, owner);
const answer = await api?.segments.list();
```

## Operations

A key ending in `?` may be missing or null.

### `segments.list`

`GET /segments` · [docs](https://documentation.onesignal.com/reference/view-segments)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 300 by default, at most 300. |

Returns an object with `segments` (a list, each an object with `id` (a string), `name?` (a string), `description?` (a string), `is_active?` (a boolean), `read_only?` (a boolean), `created_at?` (a string), `updated_at?` (a string)).

Paged (`offset`): a walk reads the records at `segments`.

### `messages.list`

`GET /notifications` on the `api` base · [docs](https://documentation.onesignal.com/reference/view-messages)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `app_id` | query | a string | yes | The App ID again: messages are read outside the app's path. |
| `limit` | query | an integer | no | 50 by default, at most 50. |
| `kind` | query | an integer | no | How the messages were made: 0 in the dashboard, 1 by the API, 3 by an automation; every kind by default. |

Returns an object with `notifications` (a list, each an object with `id` (a string), `name?` (a string), `canceled?` (a boolean), `template_id?` (a string), `queued_at?` (an integer), `send_after?` (an integer), `completed_at?` (an integer), `successful?` (an integer), `received?` (an integer), `converted?` (an integer), `failed?` (an integer), `errored?` (an integer), `remaining?` (an integer)).

Paged (`offset`): a walk reads the records at `notifications`.

### `messages.get`

`GET /notifications/{message_id}` on the `api` base · [docs](https://documentation.onesignal.com/reference/view-message)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `message_id` | path | a string | yes |  |
| `app_id` | query | a string | yes | The App ID again: messages are read outside the app's path. |

Returns an object with `id` (a string), `name?` (a string), `canceled?` (a boolean), `template_id?` (a string), `queued_at?` (an integer), `send_after?` (an integer), `completed_at?` (an integer), `successful?` (an integer), `received?` (an integer), `converted?` (an integer), `failed?` (an integer), `errored?` (an integer), `remaining?` (an integer).

### `users.get`

`GET /users/by/{alias_label}/{alias_id}` · [docs](https://documentation.onesignal.com/reference/view-user)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `alias_label` | path | a string | yes | The alias that finds the user: external_id, onesignal_id or a custom alias. |
| `alias_id` | path | a string | yes |  |

Returns an object with `identity?` (an object with `external_id?` (a string), `onesignal_id?` (a string)), `properties?` (an object with `tags?` (any JSON value), `language?` (a string), `timezone_id?` (a string), `country?` (a string), `first_active?` (an integer), `last_active?` (an integer)), `subscriptions?` (a list, each an object with `id` (a string), `type?` (a string), `token?` (a string), `enabled?` (a boolean)), or null when it is not found.

### `users.create`

`POST /users` · [docs](https://documentation.onesignal.com/reference/create-user)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `identity` | body | an object with `external_id?` (a string) | no | external_id, the user's main id, unique across users. |
| `properties` | body | an object with `tags?` (any JSON value), `language?` (a string), `timezone_id?` (a string), `country?` (a string) | no | tags: string keys and values. |
| `subscriptions` | body | a list, each an object with `type` (a string), `token` (a string), `enabled?` (a boolean) | no | Each subscription a type (Email, SMS, iOSPush, AndroidPush, ChromePush and the other push types) and its token: the email address, the E.164 phone number or the push token; subscribed unless enabled is false; enabled true (the default) resubscribes an unsubscribed email or SMS subscription. |

Give every argument of at least one set: `identity.external_id`; or `subscriptions`.

Returns an object with `identity?` (an object with `external_id?` (a string), `onesignal_id?` (a string)), `properties?` (an object with `tags?` (any JSON value), `language?` (a string), `timezone_id?` (a string), `country?` (a string), `first_active?` (an integer), `last_active?` (an integer)), `subscriptions?` (a list, each an object with `id` (a string), `type?` (a string), `token?` (a string), `enabled?` (a boolean)).

### `users.update`

`PATCH /users/by/{alias_label}/{alias_id}` · [docs](https://documentation.onesignal.com/reference/update-user)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `alias_label` | path | a string | yes | The alias that finds the user: external_id, onesignal_id or a custom alias. |
| `alias_id` | path | a string | yes |  |
| `properties` | body | an object with `tags?` (any JSON value), `language?` (a string), `timezone_id?` (a string), `country?` (a string) | no | tags: string keys and values. |

Returns an object with `properties?` (an object with `tags?` (any JSON value), `language?` (a string), `timezone_id?` (a string), `country?` (a string)).

### `events.create`

`POST /custom_events` · [docs](https://documentation.onesignal.com/reference/create-custom-events)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `events` | body | a list, each an object with `name` (a string), `external_id?` (a string), `onesignal_id?` (a string), `timestamp?` (a string), `idempotency_key?` (a string), `properties?` (any JSON value) | yes | Each event names its user by external_id or onesignal_id; timestamp is ISO 8601; an event repeated with the same idempotency_key is not processed again. |

Returns the answer as the provider sends it: the entry declares no shape.

## Webhook

The `authorization` header is the secret itself.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/onesignal` once `webhooks: { secrets: { onesignal: secret } }` holds the secret.
