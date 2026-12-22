# Twilio SendGrid

Generated from [`src/catalogue/sendgrid.ts`](../../src/catalogue/sendgrid.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://www.twilio.com/docs/sendgrid/api-reference/users-api/retrieve-your-username>
- Import: `import { sendgrid } from '0-integrations/catalogue/sendgrid'`
- Categories: mail, marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}/v3`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Region | the user | `api.sendgrid.com` | `api.sendgrid.com`, `api.eu.sendgrid.com` | api.sendgrid.com for global users and subusers; api.eu.sendgrid.com for EU regional subusers (Pro plan or above). The marketing operations need a global account: Marketing Campaigns and related features aren't supported in the EU environment. |
| `apiKey` | API key | the user, secret |  |  | A Full Access key, or one with at least whitelabel.read, user.username.read, mail.send and marketing.read (Email Marketing, which also allows its writes). Reading messages needs the paid Email Activity add-on and a key with Email Activity access. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.messages.search(…)`

`GET /messages` · [docs](<https://www.twilio.com/docs/sendgrid/api-reference/email-activity/filter-all-messages>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | `string` | yes | Filter conditions, such as to\_email="ada@example.com". |
| `limit` | query | `integer` | no | 10 by default, 1 to 1000. |

Returns `{ messages: { msg_id: string; from_email?: string; to_email?: string; subject?: string; status?: string; last_event_time?: string }[] }`.

### `api.messages.get(…)`

`GET /messages/{msg_id}` · [docs](<https://www.twilio.com/docs/sendgrid/api-reference/email-activity/filter-messages-by-message-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `msg_id` | path | `string` | yes |

Returns `{ msg_id: string; from_email?: string; to_email?: string; subject?: string; status?: string; last_event_time?: string }` (or `null` on 404).

### `api.domains.list(…)`

`GET /whitelabel/domains` · [docs](<https://www.twilio.com/docs/sendgrid/api-reference/domain-authentication/list-all-authenticated-domains>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `limit` | query | `integer` | no |

Yields `{ id: number; user_id?: number; subdomain?: string; domain?: string; username?: string; valid?: boolean; default?: boolean }`.

Paged (`offset`), read with `for await`.

### `api.emails.create(…)`

`POST /mail/send` · [docs](<https://www.twilio.com/docs/sendgrid/api-reference/mail-send/mail-send>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `personalizations` | body | `{ to: { email: string; name?: string }[]; subject?: string }[]` | yes | One envelope per message, 1 to 1000; at most 1000 recipients in all. |
| `from` | body | `{ email: string; name?: string }` | yes | A verified sender of the account. |
| `subject` | body | `string` | no | Required unless every personalization has its own. |
| `content` | body | `{ type: string; value: string }[]` | yes | At least one body, each a MIME type and its value: text/plain first, then text/html. (A template send is not declared.) |

Returns provider response as-is (or `null` when empty).

### `api.lists.list(…)`

`GET /marketing/lists` · [docs](<https://www.twilio.com/docs/sendgrid/api-reference/lists/get-all-lists>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_size` | query | `number` | no | 100 by default, at most 1000. |

Yields `{ id: string; name?: string; contact_count?: integer }`.

Paged (`nextUrl`), read with `for await`.

### `api.contacts.search(…)`

`POST /marketing/contacts/search` · [docs](<https://www.twilio.com/docs/sendgrid/api-reference/contacts/search-contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | body | `string` | yes | An SGQL condition, such as email = 'ada@example.com' (emails are stored in lower case). The first 50 matches. |

Returns `{ result?: { id: string; email?: string; first_name?: string; last_name?: string; list_ids: string[]; created_at: string; updated_at: string }[]; contact_count: number }`.

### `api.contacts.get(…)`

`GET /marketing/contacts/{id}` · [docs](<https://www.twilio.com/docs/sendgrid/api-reference/contacts/get-a-contact-by-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; email?: string; first_name?: string; last_name?: string; list_ids: string[]; created_at: string; updated_at: string }` (or `null` on 404).

### `api.contacts.create(…)`

`PUT /marketing/contacts` · [docs](<https://www.twilio.com/docs/sendgrid/api-reference/contacts/add-or-update-a-contact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contacts` | body | `{ email: string; first_name?: string; last_name?: string }[]` | yes | Up to 30,000 contacts, each identified here by its email (the page also takes other identifiers); an existing contact is updated only when all its identifiers are sent. |
| `list_ids` | body | `string[]` | no | The lists every contact is added to. This re-subscribes no one: a send to an address on the Global or Group Unsubscribes suppression lists is suppressed. |

Returns `{ job_id?: string }`.

### `api.singleSends.list(…)`

`GET /marketing/singlesends` · [docs](<https://www.twilio.com/docs/sendgrid/api-reference/single-sends/get-all-single-sends>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `page_size` | query | `integer` | no |

Yields `{ id: string; name?: string; status?: string; send_at?: string; categories?: string[]; created_at?: string; updated_at?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.singleSends.get(…)`

`GET /marketing/singlesends/{id}` · [docs](<https://www.twilio.com/docs/sendgrid/api-reference/single-sends/get-single-send-by-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; name?: string; status?: string; send_at?: string; categories?: string[]; created_at?: string; updated_at?: string }` (or `null` on 404).
