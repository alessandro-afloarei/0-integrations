# LINE

Generated from [`src/catalogue/line.ts`](../../src/catalogue/line.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.line.biz/en/reference/messaging-api/#get-bot-info>
- Id: `line`, imported from `0-integrations/catalogue/line`
- Categories: chat
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.line.me`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `channelAccessToken` | Channel access token | the person, secret |  |  | The long-lived channel access token of your own LINE Official Account's channel, from its Messaging API tab in the LINE Developers Console. A channel has one: reissuing it invalidates the current one. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.messages.create(…)`

`POST /v2/bot/message/push` · [docs](<https://developers.line.biz/en/reference/messaging-api/#send-push-message>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `to` | body | a string | yes |  |
| `messages` | body | a list, each any JSON value | yes |  |
| `notificationDisabled` | body | a boolean | no |  |

Returns an object with `sentMessages?` (a list, each an object with `id` (any JSON value), `quoteToken?` (a string)).

### `api.followers.list(…)`

`GET /v2/bot/followers/ids` · [docs](<https://developers.line.biz/en/reference/messaging-api/#get-follower-ids>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | a number | no |  |

Yields each record: a string.

Paged (`cursor`), read with `for await`.

## Webhook

HMAC-SHA256 of the raw body, base64, in the `x-line-signature` header.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/line`.
