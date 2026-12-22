# Slack

Generated from [`src/catalogue/slack.ts`](../../src/catalogue/slack.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.slack.dev/authentication/installing-with-oauth>
- Import: `import { slack } from '0-integrations/catalogue/slack'`
- Categories: chat
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Typed module: [`0-integrations/slack`](../modules/slack.md)
- Base URL: `https://{domain}/api`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.slack` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://{domain}/oauth/v2/authorize`; the code is exchanged at `https://{domain}/api/oauth.v2.access`; the access token is sent as a Bearer token in `authorization`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `domain` | Slack instance | the app (pin it in `oauth.slack.values`) | `slack.com` | `slack.com`, `slack-gov.com` | slack.com, or slack-gov.com for GovSlack, an instance of Slack designed for U.S. public sector use, whose app is registered apart on api.slack-gov.com. |

- `{botUserId}`: kept at sign-in from the token answer's `bot_user_id`.

- Redirect URI: `<baseUrl>/callback/slack`.
- Scopes: `chat:write`, `chat:write.public`, `channels:read`, `groups:read`.
- Refresh: `https://{domain}/api/oauth.v2.access`.
- Revoke: `GET /auth.revoke` with the access token.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.conversations.list(…)`

`GET /conversations.list` · [docs](<https://docs.slack.dev/reference/methods/conversations.list/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `types` | query | `string` | no | Comma-separated channel types, e.g. public\_channel,private\_channel. |
| `exclude_archived` | query | `boolean` | no |  |
| `limit` | query | `integer` | no |  |

Yields `{ id: string; name: string; is_private?: boolean }`.

Paged (`cursor`), read with `for await`.

### `api.chat.postMessage(…)`

`POST /chat.postMessage` · [docs](<https://docs.slack.dev/reference/methods/chat.postMessage/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `channel` | body | `string` | yes |
| `text` | body | `string` | yes |
| `blocks` | body | `unknown[]` | no |
| `unfurl_links` | body | `boolean` | no |
| `unfurl_media` | body | `boolean` | no |

Returns `{ ts: string }`.

## Webhook

HMAC-SHA256 of `v0:{timestamp}:{body}` (hex) in `x-slack-signature` after `v0=`.
Timestamp in `x-slack-request-timestamp` (checked for age).
Deduped on body `event_id`; deliveries without it are not deduped.
Handshake when the body's `type` is `url_verification` echoes body `challenge`.

Webhook endpoint: `<baseUrl>/webhooks/slack`.
