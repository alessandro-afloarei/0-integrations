# OneSignal

Generated from [`src/catalogue/onesignal.ts`](../../src/catalogue/onesignal.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://documentation.onesignal.com/docs/en/keys-and-ids>
- Import: `import { onesignal } from '0-integrations/catalogue/onesignal'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.onesignal.com/apps/{appId}`
- Base `api`: `https://api.onesignal.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `authorization` header as `Key {apiKey}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `appId` | App ID | the user | Your OneSignal app's App ID, a public UUID, in Settings \> Keys \& IDs. |
| `apiKey` | App API key | the user, secret | An App API key of that app, from its Settings \> Keys \& IDs (it starts with os\_v2\_app\_ and is shown once), not an Organization API key. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.segments.list(…)`

`GET /segments` · [docs](<https://documentation.onesignal.com/reference/view-segments>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 300 by default, at most 300. |

Yields `{ id: string; name?: string; description?: string; is_active?: boolean; read_only?: boolean; created_at?: string; updated_at?: string }`.

Paged (`offset`), read with `for await`.

### `api.messages.list(…)`

`GET /notifications` on the `api` base (`https://api.onesignal.com`) · [docs](<https://documentation.onesignal.com/reference/view-messages>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `app_id` | query | `string` | yes | The App ID again: messages are read outside the app's path. |
| `limit` | query | `integer` | no | 50 by default, at most 50. |
| `kind` | query | `integer` | no | How the messages were made: 0 in the dashboard, 1 by the API, 3 by an automation; every kind by default. |

Yields `{ id: string; name?: string; canceled?: boolean; template_id?: string; queued_at?: integer; send_after?: integer; completed_at?: integer; successful?: integer; received?: integer; converted?: integer; failed?: integer; errored?: integer; remaining?: integer }`.

Paged (`offset`), read with `for await`.

### `api.messages.get(…)`

`GET /notifications/{message_id}` on the `api` base (`https://api.onesignal.com`) · [docs](<https://documentation.onesignal.com/reference/view-message>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `message_id` | path | `string` | yes |  |
| `app_id` | query | `string` | yes | The App ID again: messages are read outside the app's path. |

Returns `{ id: string; name?: string; canceled?: boolean; template_id?: string; queued_at?: integer; send_after?: integer; completed_at?: integer; successful?: integer; received?: integer; converted?: integer; failed?: integer; errored?: integer; remaining?: integer }`.

### `api.users.get(…)`

`GET /users/by/{alias_label}/{alias_id}` · [docs](<https://documentation.onesignal.com/reference/view-user>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `alias_label` | path | `string` | yes | The alias that finds the user: external\_id, onesignal\_id or a custom alias. |
| `alias_id` | path | `string` | yes |  |

Returns `{ identity?: { external_id?: string; onesignal_id?: string }; properties?: { tags?: unknown; language?: string; timezone_id?: string; country?: string; first_active?: integer; last_active?: integer }; subscriptions?: { id: string; type?: string; token?: string; enabled?: boolean }[] }` (or `null` on 404).

### `api.users.create(…)`

`POST /users` · [docs](<https://documentation.onesignal.com/reference/create-user>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `identity` | body | `{ external_id?: string }` | no | external\_id, the user's main id, unique across users. |
| `properties` | body | `{ tags?: unknown; language?: string; timezone_id?: string; country?: string }` | no | tags: string keys and values. |
| `subscriptions` | body | `{ type: string; token: string; enabled?: boolean }[]` | no | Each subscription a type (Email, SMS, iOSPush, AndroidPush, ChromePush and the other push types) and its token: the email address, the E.164 phone number or the push token; subscribed unless enabled is false; enabled true (the default) resubscribes an unsubscribed email or SMS subscription. |

Require at least one set: `identity.external_id`; or `subscriptions`.

Returns `{ identity?: { external_id?: string; onesignal_id?: string }; properties?: { tags?: unknown; language?: string; timezone_id?: string; country?: string; first_active?: integer; last_active?: integer }; subscriptions?: { id: string; type?: string; token?: string; enabled?: boolean }[] }`.

### `api.users.update(…)`

`PATCH /users/by/{alias_label}/{alias_id}` · [docs](<https://documentation.onesignal.com/reference/update-user>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `alias_label` | path | `string` | yes | The alias that finds the user: external\_id, onesignal\_id or a custom alias. |
| `alias_id` | path | `string` | yes |  |
| `properties` | body | `{ tags?: unknown; language?: string; timezone_id?: string; country?: string }` | no | tags: string keys and values. |

Returns `{ properties?: { tags?: unknown; language?: string; timezone_id?: string; country?: string } }`.

### `api.events.create(…)`

`POST /custom_events` · [docs](<https://documentation.onesignal.com/reference/create-custom-events>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `events` | body | `{ name: string; external_id?: string; onesignal_id?: string; timestamp?: string; idempotency_key?: string; properties?: unknown }[]` | yes | Each event names its user by external\_id or onesignal\_id; timestamp is ISO 8601; an event repeated with the same idempotency\_key is not processed again. |

Returns provider response as-is (or `null` when empty).

## Webhook

Header `authorization` matches the shared secret.

Webhook endpoint: `<baseUrl>/webhooks/onesignal`.
