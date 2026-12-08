# Postmark

Generated from [`src/catalogue/postmark.ts`](../../src/catalogue/postmark.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://postmarkapp.com/developer/api/overview>
- Id: `postmark`, imported from `0-integrations/catalogue/postmark`
- Categories: mail
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.postmarkapp.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call in the `x-postmark-server-token` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `serverToken` | Server API token | the person, secret |  |  | For your own Postmark server: its Server API Token, on the server's API Tokens tab (Account Owners, Account Admins and Server Admins see it). A send needs a confirmed sender signature; while the account is pending approval, every recipient must share the From address's domain. Every email counts toward the plan (Free: 100 a month, no overages). |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.messages.list(…)`

`GET /messages/outbound` · [docs](<https://postmarkapp.com/developer/api/messages-api#outbound-message-search>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `count` | query | an integer | yes | At most 500; count plus offset at most 10,000, so a longer walk fails at the request that passes it. |
| `messagestream` | query | a string | no | The stream; outbound, the transactional one, by default. |

Yields each record: an object with `MessageID` (a string), `Subject?` (a string), `From?` (a string), `Recipients?` (any JSON value), `Status?` (a string), `ReceivedAt?` (a string), `Tag?` (a string), `MessageStream?` (a string).

Paged (`offset`), read with `for await`.

### `api.messages.get(…)`

`GET /messages/outbound/{messageid}/details` · [docs](<https://postmarkapp.com/developer/api/messages-api#outbound-message-details>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `messageid` | path | a string | yes |  |

Returns an object with `MessageID` (a string), `Subject?` (a string), `From?` (a string), `Recipients?` (any JSON value), `Status?` (a string), `ReceivedAt?` (a string), `Tag?` (a string), `MessageStream?` (a string), or `null` when it is not found.

### `api.messages.create(…)`

`POST /email` · [docs](<https://postmarkapp.com/developer/api/email-api#send-a-single-email>)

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

HTTP Basic: the `authorization` header is `Basic ` and the base64 of the secret, `user:password`.
Each delivery is deduped on the `x-pm-webhook-trace-id` header; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/postmark`.
