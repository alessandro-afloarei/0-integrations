# LINE

Generated from [`src/catalogue/line.ts`](../../src/catalogue/line.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.line.biz/en/reference/messaging-api/#get-bot-info>
- Import: `import { line } from '0-integrations/catalogue/line'`
- Categories: chat
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.line.me`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `channelAccessToken` | Channel access token | the user, secret | The long-lived channel access token of your own LINE Official Account's channel, from its Messaging API tab in the LINE Developers Console. A channel has one: reissuing it invalidates the current one. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.messages.create(…)`

`POST /v2/bot/message/push` · [docs](<https://developers.line.biz/en/reference/messaging-api/#send-push-message>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `to` | body | `string` | yes |
| `messages` | body | `unknown[]` | yes |
| `notificationDisabled` | body | `boolean` | no |

Returns `{ sentMessages?: { id: unknown; quoteToken?: string }[] }`.

Takes an [`idempotencyKey`](../modules/client.md#a-write-that-is-made-once), a UUID, sent as `x-line-retry-key`.

### `api.followers.list(…)`

`GET /v2/bot/followers/ids` · [docs](<https://developers.line.biz/en/reference/messaging-api/#get-follower-ids>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `limit` | query | `number` | no |

Yields `string`.

Paged (`cursor`), read with `for await`.

## Webhook

HMAC-SHA256 of the raw body (base64) in `x-line-signature`.

Webhook endpoint: `<baseUrl>/webhooks/line`.
