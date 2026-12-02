# Postmark

Generated from [`src/catalogue/postmark.ts`](../../src/catalogue/postmark.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `postmark`, imported from `0-integrations/catalogue/postmark`
- Categories: mail
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://postmarkapp.com/developer/api/overview
- Base URL: `https://api.postmarkapp.com`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `serverToken` | Server API token | the person, secret |  |  | For your own Postmark server: its Server API Token, on the server's API Tokens tab (Account Owners, Account Admins and Server Admins see it). A send needs a confirmed sender signature; while the account is pending approval, every recipient must share the From address's domain. Every email counts toward the plan (Free: 100 a month, no overages). |

```ts
import { postmark } from '0-integrations/catalogue/postmark';

// In integrations({ ... }):
entries: [postmark],

// The person's form posts { secret: { serverToken } } to https://app.example.com/api/integrations/connect/postmark.
const api = await app.open(postmark, connectionId, owner);
const answer = await api?.messages.list({ count: … });
```

## Operations

A key ending in `?` may be missing or null.

### `messages.list`

`GET /messages/outbound` · [docs](https://postmarkapp.com/developer/api/messages-api#outbound-message-search)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `count` | query | an integer | yes | At most 500; count plus offset at most 10,000, so a longer walk fails at the request that passes it. |
| `messagestream` | query | a string | no | The stream; outbound, the transactional one, by default. |

Returns an object with `TotalCount?` (an integer), `Messages` (a list, each an object with `MessageID` (a string), `Subject?` (a string), `From?` (a string), `Recipients?` (any JSON value), `Status?` (a string), `ReceivedAt?` (a string), `Tag?` (a string), `MessageStream?` (a string)).

Paged (`offset`): a walk reads the records at `Messages`.

### `messages.get`

`GET /messages/outbound/{messageid}/details` · [docs](https://postmarkapp.com/developer/api/messages-api#outbound-message-details)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `messageid` | path | a string | yes |  |

Returns an object with `MessageID` (a string), `Subject?` (a string), `From?` (a string), `Recipients?` (any JSON value), `Status?` (a string), `ReceivedAt?` (a string), `Tag?` (a string), `MessageStream?` (a string), or null when it is not found.

### `messages.create`

`POST /email` · [docs](https://postmarkapp.com/developer/api/email-api#send-a-single-email)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `From` | body | a string | yes | A confirmed sender signature's address. |
| `To` | body | a string | yes | Comma-separated; at most 50 recipients with Cc and Bcc. |
| `Subject` | body | a string | no |  |
| `HtmlBody` | body | a string | no |  |
| `TextBody` | body | a string | no |  |
| `MessageStream` | body | a string | no | The stream it is sent on; outbound by default. |

Give every argument of at least one set: `HtmlBody`; or `TextBody`.

Returns an object with `To?` (a string), `SubmittedAt?` (a string), `MessageID` (a string).

## Webhook

HTTP Basic: `authorization` holds the secret, `user:password`.
Each delivery is deduped on the `x-pm-webhook-trace-id` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/postmark` once `webhooks: { secrets: { postmark: secret } }` holds the secret.
