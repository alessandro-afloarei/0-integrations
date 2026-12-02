# LINE

Generated from [`src/catalogue/line.ts`](../../src/catalogue/line.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `line`, imported from `0-integrations/catalogue/line`
- Categories: chat
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.line.biz/en/reference/messaging-api/#get-bot-info
- Base URL: `https://api.line.me`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `channelAccessToken` | Channel access token | the person, secret |  |  | The long-lived channel access token of your own LINE Official Account's channel, from its Messaging API tab in the LINE Developers Console. A channel has one: reissuing it invalidates the current one. |

```ts
import { line } from '0-integrations/catalogue/line';

// In integrations({ ... }):
entries: [line],

// The person's form posts { secret: { channelAccessToken } } to https://app.example.com/api/integrations/connect/line.
const api = await app.open(line, connectionId, owner);
const answer = await api?.messages.create({ to: …, messages: … });
```

## Operations

A key ending in `?` may be missing or null.

### `messages.create`

`POST /v2/bot/message/push` · [docs](https://developers.line.biz/en/reference/messaging-api/#send-push-message)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `to` | body | a string | yes |  |
| `messages` | body | a list, each any JSON value | yes |  |
| `notificationDisabled` | body | a boolean | no |  |

Returns an object with `sentMessages?` (a list, each an object with `id` (any JSON value), `quoteToken?` (a string)).

### `followers.list`

`GET /v2/bot/followers/ids` · [docs](https://developers.line.biz/en/reference/messaging-api/#get-follower-ids)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | a number | no |  |

Returns an object with `userIds` (a list, each a string), `next?` (a string).

Paged (`cursor`): a walk reads the records at `userIds`.

## Webhook

HMAC-SHA256 of the raw body, base64, in the `x-line-signature` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/line` once `webhooks: { secrets: { line: secret } }` holds the secret.
