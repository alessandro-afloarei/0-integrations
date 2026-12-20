# Postmark

Generated from [`src/catalogue/postmark.ts`](../../src/catalogue/postmark.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://postmarkapp.com/developer/api/overview>
- Import: `import { postmark } from '0-integrations/catalogue/postmark'`
- Categories: mail
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.postmarkapp.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `x-postmark-server-token` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `serverToken` | Server API token | the user, secret | For your own Postmark server: its Server API Token, on the server's API Tokens tab (Account Owners, Account Admins and Server Admins see it). A send needs a confirmed sender signature; while the account is pending approval, every recipient must share the From address's domain. Every email counts toward the plan (Free: 100 a month, no overages). |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.messages.list(…)`

`GET /messages/outbound` · [docs](<https://postmarkapp.com/developer/api/messages-api#outbound-message-search>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `count` | query | `integer` | yes | At most 500; count plus offset at most 10,000, so a longer walk fails at the request that passes it. |
| `messagestream` | query | `string` | no | The stream; outbound, the transactional one, by default. |

Yields `{ MessageID: string; Subject?: string; From?: string; Recipients?: unknown; Status?: string; ReceivedAt?: string; Tag?: string; MessageStream?: string }`.

Paged (`offset`), read with `for await`.

### `api.messages.get(…)`

`GET /messages/outbound/{messageid}/details` · [docs](<https://postmarkapp.com/developer/api/messages-api#outbound-message-details>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `messageid` | path | `string` | yes |

Returns `{ MessageID: string; Subject?: string; From?: string; Recipients?: unknown; Status?: string; ReceivedAt?: string; Tag?: string; MessageStream?: string }` (or `null` on 404).

### `api.messages.create(…)`

`POST /email` · [docs](<https://postmarkapp.com/developer/api/email-api#send-a-single-email>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `From` | body | `string` | yes | A confirmed sender signature's address. |
| `To` | body | `string` | yes | Comma-separated; at most 50 recipients with Cc and Bcc. |
| `Subject` | body | `string` | no |  |
| `HtmlBody` | body | `string` | no |  |
| `TextBody` | body | `string` | no |  |
| `MessageStream` | body | `string` | no | The stream it is sent on; outbound by default. |

Require at least one set: `HtmlBody`; or `TextBody`.

Returns `{ To?: string; SubmittedAt?: string; MessageID: string }`.

## Webhook

HTTP Basic: `authorization` is `Basic ` + base64(`user:password`).
Deduped on `x-pm-webhook-trace-id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/postmark`.
