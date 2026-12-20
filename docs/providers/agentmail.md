# AgentMail

Generated from [`src/catalogue/agentmail.ts`](../../src/catalogue/agentmail.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://agentmail.to/docs/api-reference/auth/me>
- Import: `import { agentmail } from '0-integrations/catalogue/agentmail'`
- Categories: mail
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}/v0`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | AgentMail host | the user | `api.agentmail.to` | `api.agentmail.to`, `api.agentmail.eu` | api.agentmail.to, or api.agentmail.eu for an EU organization (the Enterprise plan). |
| `apiKey` | API key | the user, secret |  |  | Create it in the AgentMail Console under API Keys (it starts with am\_ and is shown once). An organization key reaches every inbox; a pod or inbox key only its own. Each email sent counts against your plan (Free: 100 a day). |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.messages.list(…)`

`GET /inboxes/{inbox_id}/messages` · [docs](<https://agentmail.to/docs/api-reference/inboxes/messages/list>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `inbox_id` | path | `string` | yes |
| `before` | query | `string` | no |
| `after` | query | `string` | no |
| `limit` | query | `integer` | no |

Yields `{ message_id: string; thread_id: string; inbox_id: string; labels: string[]; timestamp: string; from: string; to: string[]; subject?: string }`.

Paged (`cursor`), read with `for await`.

### `api.messages.get(…)`

`GET /inboxes/{inbox_id}/messages/{message_id}` · [docs](<https://agentmail.to/docs/api-reference/inboxes/messages/get>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `inbox_id` | path | `string` | yes |
| `message_id` | path | `string` | yes |

Returns `{ message_id: string; thread_id: string; inbox_id: string; labels: string[]; timestamp: string; from: string; to: string[]; subject?: string }` (or `null` on 404).

### `api.inboxes.list(…)`

`GET /inboxes` · [docs](<https://agentmail.to/docs/api-reference/inboxes/list>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `limit` | query | `integer` | no |

Yields `{ inbox_id: string; pod_id: string; email: string; created_at: string; updated_at: string; display_name?: string; status?: string }`.

Paged (`cursor`), read with `for await`.

### `api.drafts.create(…)`

`POST /inboxes/{inbox_id}/drafts` · [docs](<https://agentmail.to/docs/api-reference/inboxes/drafts/create>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `inbox_id` | path | `string` | yes |
| `to` | body | `string[]` | no |
| `cc` | body | `string[]` | no |
| `bcc` | body | `string[]` | no |
| `subject` | body | `string` | no |
| `text` | body | `string` | no |
| `html` | body | `string` | no |
| `in_reply_to` | body | `string` | no |

Returns `{ draft_id: string; inbox_id: string; subject?: string }`.

### `api.messages.create(…)`

`POST /inboxes/{inbox_id}/messages/send` · [docs](<https://agentmail.to/docs/api-reference/inboxes/messages/send>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `inbox_id` | path | `string` | yes |
| `to` | body | `string[]` | no |
| `cc` | body | `string[]` | no |
| `bcc` | body | `string[]` | no |
| `subject` | body | `string` | no |
| `text` | body | `string` | no |
| `html` | body | `string` | no |

Returns `{ message_id: string; thread_id: string }`.

## Webhook

Standard Webhooks: base64 secret (optional `whsec_` prefix).
Deduped on body `event_id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/agentmail`.
