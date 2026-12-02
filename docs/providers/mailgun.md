# Mailgun

Generated from [`src/catalogue/mailgun.ts`](../../src/catalogue/mailgun.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `mailgun`, imported from `0-integrations/catalogue/mailgun`
- Categories: mail
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://documentation.mailgun.com/docs/mailgun/api-reference/mg-auth
- Base URL: `https://{apiHost}`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Region | the person | `api.mailgun.net` | `api.mailgun.net`, `api.eu.mailgun.net`, `api.au.mailgun.net` | The region your sending domains were created in: api.mailgun.net (US), api.eu.mailgun.net (EU) or api.au.mailgun.net (AU, contract only). Domains, messages and events stay in their region; API keys are shared across regions, except AU. |
| `apiKey` | API key | the person, secret |  |  | An account API key, from Account Settings, then API Keys (shown once). On Enterprise and certain Business plans, make it with the Developer role: it reads and writes domains, messages, webhooks, logs, tags, metrics, suppressions, routes, mailing lists, templates, IPs, IP pools, subaccounts, validations, secure tracking, the IP allowlist and account management (account settings and the webhook signing key), reads the custom message limit, and lists SMTP credential metadata and API keys. Otherwise an account key has complete access to your account. A message sent to a mailing list's address goes to each of its members. Every message sent is charged, test mode included. |

```ts
import { mailgun } from '0-integrations/catalogue/mailgun';

// In integrations({ ... }):
entries: [mailgun],

// The person's form posts { secret: { apiKey }, values: { apiHost } } to https://app.example.com/api/integrations/connect/mailgun.
const api = await app.open(mailgun, connectionId, owner);
const answer = await api?.domains.list();
```

## Operations

A key ending in `?` may be missing or null.

### `domains.list`

`GET /v4/domains` · [docs](https://documentation.mailgun.com/docs/mailgun/api-reference/send/mailgun/domains/get-v4-domains)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 100 by default, at most 1000. |
| `state` | query | a string, one of `active`, `unverified`, `disabled` | no |  |

Returns an object with `total_count` (an integer), `items` (a list, each an object with `id` (a string), `name` (a string), `state?` (a string), `type?` (a string), `is_disabled?` (a boolean), `created_at?` (a string), `subaccount_id?` (a string)).

Paged (`offset`): a walk reads the records at `items`.

### `events.list`

`GET /v3/{domain_name}/events` · [docs](https://documentation.mailgun.com/docs/mailgun/api-reference/send/mailgun/events/get-v3-domain_name-events)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `domain_name` | path | a string | yes | A sending domain of the region. |
| `begin` | query | a string | no | The start of the time range, in epoch seconds. |
| `end` | query | a string | no | The end of the time range, in epoch seconds. |
| `ascending` | query | a string, one of `yes`, `no` | no | The time order. |
| `limit` | query | an integer | no | At most 300. |
| `event` | query | a string | no |  |
| `message-id` | query | a string | no | The id a send answered. |

Give every argument of at least one set: `end`; or `ascending`.

Returns an object with `items` (a list, each an object with `id` (a string), `event?` (a string), `timestamp?` (a number), `severity?` (a string), `message?` (an object with `headers?` (an object with `message-id?` (a string), `from?` (a string), `to?` (a string), `subject?` (a string))), `storage?` (an object with `key?` (a string)), `envelope?` (an object with `targets?` (a string))), `paging?` (an object with `next?` (a string)).

### `messages.get`

`GET /v3/domains/{domain_name}/messages/{storage_key}` · [docs](https://documentation.mailgun.com/docs/mailgun/api-reference/send/mailgun/messages/get-v3-domains--domain-name--messages--storage-key-)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `domain_name` | path | a string | yes | A sending domain of the region. |
| `storage_key` | path | a string | yes | An event's storage key, kept for the domain's message retention. |

Returns an object with `Message-Id` (a string), `From?` (a string), `To?` (a string), `Subject?` (a string), `sender?` (a string), `recipients?` (a string), `body-plain?` (any JSON value), `body-html?` (any JSON value), or null when it is not found.

### `messages.create`

`POST /v3/{domain_name}/messages` · [docs](https://documentation.mailgun.com/docs/mailgun/api-reference/send/mailgun/messages/post-v3--domain-name--messages)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `domain_name` | path | a string | yes | A sending domain of the region. |
| `from` | form | a string | yes | An address of the domain, or "Name <address>". |
| `to` | form | a string | yes | One recipient, or several separated by commas; a mailing list's address reaches each of its members. |
| `cc` | form | a string | no |  |
| `bcc` | form | a string | no |  |
| `subject` | form | a string | yes |  |
| `text` | form | a string | no |  |
| `html` | form | a string | no |  |

Give every argument of at least one set: `text`; or `html`.

Returns an object with `id` (a string), `message` (a string).
