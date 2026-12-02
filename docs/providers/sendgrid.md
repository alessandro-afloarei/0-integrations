# Twilio SendGrid

Generated from [`src/catalogue/sendgrid.ts`](../../src/catalogue/sendgrid.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `sendgrid`, imported from `0-integrations/catalogue/sendgrid`
- Categories: mail, marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://www.twilio.com/docs/sendgrid/api-reference/users-api/retrieve-your-username
- Base URL: `https://{apiHost}/v3`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Region | the person | `api.sendgrid.com` | `api.sendgrid.com`, `api.eu.sendgrid.com` | api.sendgrid.com for global users and subusers; api.eu.sendgrid.com for EU regional subusers (Pro plan or above). The marketing operations need a global account: Marketing Campaigns and related features aren't supported in the EU environment. |
| `apiKey` | API key | the person, secret |  |  | A Full Access key, or one with at least whitelabel.read, user.username.read, mail.send and marketing.read (Email Marketing, which also allows its writes). Reading messages needs the paid Email Activity add-on and a key with Email Activity access. |

```ts
import { sendgrid } from '0-integrations/catalogue/sendgrid';

// In integrations({ ... }):
entries: [sendgrid],

// The person's form posts { secret: { apiKey }, values: { apiHost } } to https://app.example.com/api/integrations/connect/sendgrid.
const api = await app.open(sendgrid, connectionId, owner);
const answer = await api?.messages.search({ query: … });
```

## Operations

A key ending in `?` may be missing or null.

### `messages.search`

`GET /messages` · [docs](https://www.twilio.com/docs/sendgrid/api-reference/email-activity/filter-all-messages)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | a string | yes | Filter conditions, such as to_email="ada@example.com". |
| `limit` | query | an integer | no | 10 by default, 1 to 1000. |

Returns an object with `messages` (a list, each an object with `msg_id` (a string), `from_email?` (a string), `to_email?` (a string), `subject?` (a string), `status?` (a string), `last_event_time?` (a string)).

### `messages.get`

`GET /messages/{msg_id}` · [docs](https://www.twilio.com/docs/sendgrid/api-reference/email-activity/filter-messages-by-message-id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `msg_id` | path | a string | yes |  |

Returns an object with `msg_id` (a string), `from_email?` (a string), `to_email?` (a string), `subject?` (a string), `status?` (a string), `last_event_time?` (a string), or null when it is not found.

### `domains.list`

`GET /whitelabel/domains` · [docs](https://www.twilio.com/docs/sendgrid/api-reference/domain-authentication/list-all-authenticated-domains)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no |  |

Returns a list, each an object with `id` (a number), `user_id?` (a number), `subdomain?` (a string), `domain?` (a string), `username?` (a string), `valid?` (a boolean), `default?` (a boolean).

Paged (`offset`): a walk reads each answer.

### `emails.create`

`POST /mail/send` · [docs](https://www.twilio.com/docs/sendgrid/api-reference/mail-send/mail-send)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `personalizations` | body | a list, each an object with `to` (a list, each an object with `email` (a string), `name?` (a string)), `subject?` (a string) | yes | One envelope per message, 1 to 1000; at most 1000 recipients in all. |
| `from` | body | an object with `email` (a string), `name?` (a string) | yes | A verified sender of the account. |
| `subject` | body | a string | no | Required unless every personalization has its own. |
| `content` | body | a list, each an object with `type` (a string), `value` (a string) | yes | At least one body, each a MIME type and its value: text/plain first, then text/html. (A template send is not declared.) |

Returns the answer as the provider sends it: the entry declares no shape.

### `lists.list`

`GET /marketing/lists` · [docs](https://www.twilio.com/docs/sendgrid/api-reference/lists/get-all-lists)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_size` | query | a number | no | 100 by default, at most 1000. |

Returns an object with `result` (a list, each an object with `id` (a string), `name?` (a string), `contact_count?` (an integer)).

Paged (`nextUrl`): a walk reads the records at `result`.

### `contacts.search`

`POST /marketing/contacts/search` · [docs](https://www.twilio.com/docs/sendgrid/api-reference/contacts/search-contacts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | body | a string | yes | An SGQL condition, such as email = 'ada@example.com' (emails are stored in lower case). The first 50 matches. |

Returns an object with `result?` (a list, each an object with `id` (a string), `email?` (a string), `first_name?` (a string), `last_name?` (a string), `list_ids` (a list, each a string), `created_at` (a string), `updated_at` (a string)), `contact_count` (a number).

### `contacts.get`

`GET /marketing/contacts/{id}` · [docs](https://www.twilio.com/docs/sendgrid/api-reference/contacts/get-a-contact-by-id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `email?` (a string), `first_name?` (a string), `last_name?` (a string), `list_ids` (a list, each a string), `created_at` (a string), `updated_at` (a string), or null when it is not found.

### `contacts.create`

`PUT /marketing/contacts` · [docs](https://www.twilio.com/docs/sendgrid/api-reference/contacts/add-or-update-a-contact)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contacts` | body | a list, each an object with `email` (a string), `first_name?` (a string), `last_name?` (a string) | yes | Up to 30,000 contacts, each identified here by its email (the page also takes other identifiers); an existing contact is updated only when all its identifiers are sent. |
| `list_ids` | body | a list, each a string | no | The lists every contact is added to. This re-subscribes no one: a send to an address on the Global or Group Unsubscribes suppression lists is suppressed. |

Returns an object with `job_id?` (a string).

### `singleSends.list`

`GET /marketing/singlesends` · [docs](https://www.twilio.com/docs/sendgrid/api-reference/single-sends/get-all-single-sends)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_size` | query | an integer | no |  |

Returns an object with `result` (a list, each an object with `id` (a string), `name?` (a string), `status?` (a string), `send_at?` (a string), `categories?` (a list, each a string), `created_at?` (a string), `updated_at?` (a string)).

Paged (`nextUrl`): a walk reads the records at `result`.

### `singleSends.get`

`GET /marketing/singlesends/{id}` · [docs](https://www.twilio.com/docs/sendgrid/api-reference/single-sends/get-single-send-by-id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `name?` (a string), `status?` (a string), `send_at?` (a string), `categories?` (a list, each a string), `created_at?` (a string), `updated_at?` (a string), or null when it is not found.
