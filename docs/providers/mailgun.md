# Mailgun

Generated from [`src/catalogue/mailgun.ts`](../../src/catalogue/mailgun.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://documentation.mailgun.com/docs/mailgun/api-reference/mg-auth>
- Import: `import { mailgun } from '0-integrations/catalogue/mailgun'`
- Categories: mail
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `api` and password `{apiKey}`; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Region | the user | `api.mailgun.net` | `api.mailgun.net`, `api.eu.mailgun.net`, `api.au.mailgun.net` | The region your sending domains were created in: api.mailgun.net (US), api.eu.mailgun.net (EU) or api.au.mailgun.net (AU, contract only). Domains, messages and events stay in their region; API keys are shared across regions, except AU. |
| `apiKey` | API key | the user, secret |  |  | An account API key, from Account Settings, then API Keys (shown once). On Enterprise and certain Business plans, make it with the Developer role: it reads and writes domains, messages, webhooks, logs, tags, metrics, suppressions, routes, mailing lists, templates, IPs, IP pools, subaccounts, validations, secure tracking, the IP allowlist and account management (account settings and the webhook signing key), reads the custom message limit, and lists SMTP credential metadata and API keys. Otherwise an account key has complete access to your account. A message sent to a mailing list's address goes to each of its members. Every message sent is charged, test mode included. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.domains.list(…)`

`GET /v4/domains` · [docs](<https://documentation.mailgun.com/docs/mailgun/api-reference/send/mailgun/domains/get-v4-domains>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 100 by default, at most 1000. |
| `state` | query | `string` (`active`, `unverified`, `disabled`) | no |  |

Yields `{ id: string; name: string; state?: string; type?: string; is_disabled?: boolean; created_at?: string; subaccount_id?: string }`.

Paged (`offset`), read with `for await`.

### `api.events.list(…)`

`GET /v3/{domain_name}/events` · [docs](<https://documentation.mailgun.com/docs/mailgun/api-reference/send/mailgun/events/get-v3-domain_name-events>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `domain_name` | path | `string` | yes | A sending domain of the region. |
| `begin` | query | `string` | no | The start of the time range, in epoch seconds. |
| `end` | query | `string` | no | The end of the time range, in epoch seconds. |
| `ascending` | query | `string` (`yes`, `no`) | no | The time order. |
| `limit` | query | `integer` | no | At most 300. |
| `event` | query | `string` | no |  |
| `message-id` | query | `string` | no | The id a send answered. |

Require at least one set: `end`; or `ascending`.

Returns `{ items: { id: string; event?: string; timestamp?: number; severity?: string; message?: { headers?: { "message-id"?: string; from?: string; to?: string; subject?: string } }; storage?: { key?: string }; envelope?: { targets?: string } }[]; paging?: { next?: string } }`.

### `api.messages.get(…)`

`GET /v3/domains/{domain_name}/messages/{storage_key}` · [docs](<https://documentation.mailgun.com/docs/mailgun/api-reference/send/mailgun/messages/get-v3-domains--domain-name--messages--storage-key->)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `domain_name` | path | `string` | yes | A sending domain of the region. |
| `storage_key` | path | `string` | yes | An event's storage key, kept for the domain's message retention. |

Returns `{ "Message-Id": string; From?: string; To?: string; Subject?: string; sender?: string; recipients?: string; "body-plain"?: unknown; "body-html"?: unknown }` (or `null` on 404).

### `api.messages.create(…)`

`POST /v3/{domain_name}/messages` · `multipart/form-data` · [docs](<https://documentation.mailgun.com/docs/mailgun/api-reference/send/mailgun/messages/post-v3--domain-name--messages>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `domain_name` | path | `string` | yes | A sending domain of the region. |
| `from` | form | `string` | yes | An address of the domain, or "Name \<address\>". |
| `to` | form | `string` | yes | One recipient, or several separated by commas; a mailing list's address reaches each of its members. |
| `cc` | form | `string` | no |  |
| `bcc` | form | `string` | no |  |
| `subject` | form | `string` | yes |  |
| `text` | form | `string` | no |  |
| `html` | form | `string` | no |  |

Require at least one set: `text`; or `html`.

Returns `{ id: string; message: string }`.
