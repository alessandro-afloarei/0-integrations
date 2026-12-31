# SparkPost

Generated from [`src/catalogue/sparkpost.ts`](../../src/catalogue/sparkpost.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.sparkpost.com/api/>
- Import: `import { sparkpost } from '0-integrations/catalogue/sparkpost'`
- Categories: mail
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}/api/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### Key

The user enters a key, sent on every call in the `authorization` header; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Region | the user | `api.sparkpost.com` | `api.sparkpost.com`, `api.eu.sparkpost.com` | api.sparkpost.com for a SparkPost account, api.eu.sparkpost.com for a SparkPost EU account: an account of one cannot be used in the other. An Enterprise account with its own endpoint cannot connect. |
| `apiKey` | API key | the user, secret |  |  | An API key from the API Keys page of your SparkPost or SparkPost EU account, given only the permissions this connection uses: reading the account and its sending domains, and sending transmissions. A key with more permissions can also do all they allow. Every email sent counts toward the plan's daily and monthly sending limits. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.sendingDomains.list(…)`

`GET /sending-domains` · [docs](<https://developers.sparkpost.com/api/sending-domains/>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `ownership_verified` | query | `boolean` | no |

Returns `{ results: { domain: string; tracking_domain?: string; status?: { ownership_verified?: boolean; dkim_status?: string; cname_status?: string; compliance_status?: string }; shared_with_subaccounts?: boolean; subaccount_id?: integer; is_default_bounce_domain?: boolean; creation_time?: string }[] }`.

### `api.transmissions.create(…)`

`POST /transmissions` · [docs](<https://developers.sparkpost.com/api/transmissions/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `recipients` | body | `{ address: { email: string; name?: string } }[]` | yes | Each recipient's address, and its name. |
| `content` | body | `{ from: string; subject: string; text?: string; html?: string }` | yes | Inline content: `from` an address of a verified sending domain, and a text or an HTML body. |
| `idempotency-key` | header | `string` | no | Letters, digits, `.`, `_` and `-`, 1 to 255: within 24 hours a repeat with the same body answers as the first did. |

Require at least one set: `content.text`; or `content.html`.

Returns `{ results: { id: string; total_accepted_recipients?: integer; total_rejected_recipients?: integer } }`.

Takes an [`idempotencyKey`](../modules/client.md#a-write-that-is-made-once) of up to 255 characters, sent as `idempotency-key`.

## Webhook

HTTP Basic: `authorization` is `Basic ` + base64(`user:password`).
Deduped on `x-messagesystems-batch-id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/sparkpost`.
