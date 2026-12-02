# AgentMail

Generated from [`src/catalogue/agentmail.ts`](../../src/catalogue/agentmail.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `agentmail`, imported from `0-integrations/catalogue/agentmail`
- Categories: mail
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://agentmail.to/docs/api-reference/auth/me
- Base URL: `https://{apiHost}/v0`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | AgentMail host | the person | `api.agentmail.to` | `api.agentmail.to`, `api.agentmail.eu` | api.agentmail.to, or api.agentmail.eu for an EU organization (the Enterprise plan). |
| `apiKey` | API key | the person, secret |  |  | Create it in the AgentMail Console under API Keys (it starts with am_ and is shown once). An organization key reaches every inbox; a pod or inbox key only its own. Each email sent counts against your plan (Free: 100 a day). |

```ts
import { agentmail } from '0-integrations/catalogue/agentmail';

// In integrations({ ... }):
entries: [agentmail],

// The person's form posts { secret: { apiKey }, values: { apiHost } } to https://app.example.com/api/integrations/connect/agentmail.
const api = await app.open(agentmail, connectionId, owner);
const answer = await api?.messages.list({ inbox_id: … });
```

## Operations

A key ending in `?` may be missing or null.

### `messages.list`

`GET /inboxes/{inbox_id}/messages` · [docs](https://agentmail.to/docs/api-reference/inboxes/messages/list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `inbox_id` | path | a string | yes |  |
| `before` | query | a string | no |  |
| `after` | query | a string | no |  |
| `limit` | query | an integer | no |  |

Returns an object with `messages` (a list, each an object with `message_id` (a string), `thread_id` (a string), `inbox_id` (a string), `labels` (a list, each a string), `timestamp` (a string), `from` (a string), `to` (a list, each a string), `subject?` (a string)).

Paged (`cursor`): a walk reads the records at `messages`.

### `messages.get`

`GET /inboxes/{inbox_id}/messages/{message_id}` · [docs](https://agentmail.to/docs/api-reference/inboxes/messages/get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `inbox_id` | path | a string | yes |  |
| `message_id` | path | a string | yes |  |

Returns an object with `message_id` (a string), `thread_id` (a string), `inbox_id` (a string), `labels` (a list, each a string), `timestamp` (a string), `from` (a string), `to` (a list, each a string), `subject?` (a string), or null when it is not found.

### `inboxes.list`

`GET /inboxes` · [docs](https://agentmail.to/docs/api-reference/inboxes/list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no |  |

Returns an object with `inboxes` (a list, each an object with `inbox_id` (a string), `pod_id` (a string), `email` (a string), `created_at` (a string), `updated_at` (a string), `display_name?` (a string), `status?` (a string)).

Paged (`cursor`): a walk reads the records at `inboxes`.

### `drafts.create`

`POST /inboxes/{inbox_id}/drafts` · [docs](https://agentmail.to/docs/api-reference/inboxes/drafts/create)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `inbox_id` | path | a string | yes |  |
| `to` | body | a list, each a string | no |  |
| `cc` | body | a list, each a string | no |  |
| `bcc` | body | a list, each a string | no |  |
| `subject` | body | a string | no |  |
| `text` | body | a string | no |  |
| `html` | body | a string | no |  |
| `in_reply_to` | body | a string | no |  |

Returns an object with `draft_id` (a string), `inbox_id` (a string), `subject?` (a string).

### `messages.create`

`POST /inboxes/{inbox_id}/messages/send` · [docs](https://agentmail.to/docs/api-reference/inboxes/messages/send)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `inbox_id` | path | a string | yes |  |
| `to` | body | a list, each a string | no |  |
| `cc` | body | a list, each a string | no |  |
| `bcc` | body | a list, each a string | no |  |
| `subject` | body | a string | no |  |
| `text` | body | a string | no |  |
| `html` | body | a string | no |  |

Returns an object with `message_id` (a string), `thread_id` (a string).

## Webhook

Standard Webhooks: the secret base64, after an optional `whsec_`.
Each delivery is deduped on `event_id`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/agentmail` once `webhooks: { secrets: { agentmail: secret } }` holds the secret.
