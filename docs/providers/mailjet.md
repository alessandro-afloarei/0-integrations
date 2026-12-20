# Mailjet

Generated from [`src/catalogue/mailjet.ts`](../../src/catalogue/mailjet.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://dev.mailjet.com/openapi/openapi-mailjet/settings/get_v3_user>
- Import: `import { mailjet } from '0-integrations/catalogue/mailjet'`
- Categories: marketing, mail
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{publicKey}` and password `{privateKey}`; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Mailjet host | the user | `api.mailjet.com` | `api.mailjet.com`, `api.us.mailjet.com` | api.mailjet.com, or api.us.mailjet.com for an account moved to Mailjet's US architecture. |
| `publicKey` | Public API key | the user |  |  |  |
| `privateKey` | Private API key | the user, secret |  |  | For your own Mailjet account: both keys are under Account Settings, then API Keys. A send must come from an active sender, and every email counts toward the plan (Free: 6,000 a month, 200 a day). |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.messages.list(…)`

`GET /v3/REST/message` · [docs](<https://dev.mailjet.com/openapi/openapi-mailjet/messages/get_v3_message>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `Limit` | query | `integer` | no | 10 by default, at most 1000. |
| `ShowSubject` | query | `boolean` | no | True to read each message's Subject. |
| `ShowContactAlt` | query | `boolean` | no | True to read each recipient's address as ContactAlt. |

Yields `{ ID: integer; UUID?: string; Status?: string; ArrivedAt?: string; Subject?: string; ContactAlt?: string; SenderID?: integer; ContactID?: integer }`.

Paged (`offset`), read with `for await`.

### `api.messages.get(…)`

`GET /v3/REST/message/{message_ID}` · [docs](<https://dev.mailjet.com/openapi/openapi-mailjet/messages/get_v3_message_id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `message_ID` | path | `integer` | yes |

Returns `{ Data: { ID: integer; UUID?: string; Status?: string; ArrivedAt?: string; Subject?: string; ContactAlt?: string; SenderID?: integer; ContactID?: integer }[] }` (or `null` on 404).

### `api.dns.list(…)`

`GET /v3/REST/dns` · [docs](<https://dev.mailjet.com/openapi/openapi-mailjet/sender-addresses-and-domains/get_v3_dns>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `Limit` | query | `integer` | no | 10 by default, at most 1000. |

Yields `{ ID: integer; Domain?: string; DKIMStatus?: string; SPFStatus?: string; LastCheckAt?: string; IsCheckInProgress?: boolean }`.

Paged (`offset`), read with `for await`.

### `api.messages.create(…)`

`POST /v3.1/send` · [docs](<https://dev.mailjet.com/openapi/openapi-mailjet/send-emails/postsendv31>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `Messages` | body | `{ From: { Email: string; Name?: string }; To: { Email: string; Name?: string }[]; Subject?: string; TextPart?: string; HTMLPart?: string }[]` | yes | At most 50 messages; each needs a TextPart or an HTMLPart. |

Returns `{ Messages?: { Status?: string; To?: { Email?: string; MessageUUID?: string; MessageID?: integer }[] }[] }`.

### `api.contactLists.list(…)`

`GET /v3/REST/contactslist` · [docs](<https://dev.mailjet.com/openapi/openapi-mailjet/contacts/get_v3_contactslist>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `Limit` | query | `integer` | no | 10 by default, at most 1000. |
| `Name` | query | `string` | no |  |
| `IsDeleted` | query | `boolean` | no |  |

Yields `{ ID: integer; Name?: string; SubscriberCount?: integer; IsDeleted?: boolean; CreatedAt?: string; Address?: string }`.

Paged (`offset`), read with `for await`.

### `api.contacts.list(…)`

`GET /v3/REST/contact` · [docs](<https://dev.mailjet.com/openapi/openapi-mailjet/contacts/get_v3_contact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `Limit` | query | `integer` | no | 10 by default, at most 1000. |
| `ContactsList` | query | `integer` | no | Only the contacts of this contact list. |
| `IsExcludedFromCampaigns` | query | `boolean` | no |  |

Yields `{ ID: integer; Email?: string; Name?: string; IsExcludedFromCampaigns?: boolean; IsOptInPending?: boolean; CreatedAt?: string; LastUpdateAt?: string; UnsubscribedAt?: string }`.

Paged (`offset`), read with `for await`.

### `api.contacts.get(…)`

`GET /v3/REST/contact/{contact_ID}` · [docs](<https://dev.mailjet.com/openapi/openapi-mailjet/contacts/get_v3_contact_id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contact_ID` | path | `string` | yes | The contact's ID (as text) or its email address. |

Returns `{ Data: { ID: integer; Email?: string; Name?: string; IsExcludedFromCampaigns?: boolean; IsOptInPending?: boolean; CreatedAt?: string; LastUpdateAt?: string; UnsubscribedAt?: string }[] }` (or `null` on 404).

### `api.contacts.create(…)`

`POST /v3/REST/contact` · [docs](<https://dev.mailjet.com/openapi/openapi-mailjet/contacts/post_v3_contact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `Email` | body | `string` | yes | Not already a contact of the account. |
| `Name` | body | `string` | no |  |
| `IsExcludedFromCampaigns` | body | `boolean` | no | True keeps the contact from every marketing email; false takes it off that exclusion list. No page says whether false re-subscribes a contact who unsubscribed. |

Returns `{ Data: { ID: integer; Email?: string; Name?: string; IsExcludedFromCampaigns?: boolean; IsOptInPending?: boolean; CreatedAt?: string; LastUpdateAt?: string; UnsubscribedAt?: string }[] }`.

### `api.contacts.update(…)`

`PUT /v3/REST/contact/{contact_ID}` · [docs](<https://dev.mailjet.com/openapi/openapi-mailjet/contacts/put_v3_contact_id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contact_ID` | path | `string` | yes | The contact's ID (as text) or its email address. |
| `Name` | body | `string` | no |  |
| `IsExcludedFromCampaigns` | body | `boolean` | no | True keeps the contact from every marketing email; false takes it off that exclusion list. No page says whether false re-subscribes a contact who unsubscribed. |

Returns `{ Data: { ID: integer; Email?: string; Name?: string; IsExcludedFromCampaigns?: boolean; IsOptInPending?: boolean; CreatedAt?: string; LastUpdateAt?: string; UnsubscribedAt?: string }[] }`.

### `api.campaigns.list(…)`

`GET /v3/REST/campaign` · [docs](<https://dev.mailjet.com/openapi/openapi-mailjet/campaigns/get_v3_campaign>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `Limit` | query | `integer` | no | 10 by default, at most 1000. |
| `Offset` | query | `integer` | no | The index of the first campaign, 0 by default. |
| `FromTS` | query | `string` | no | Campaigns sent after this time (Unix or RFC 3339). With no query parameter, only the campaigns sent since 00:00 UTC today are answered. |
| `FromType` | query | `integer` | no | 1 transactional, 2 marketing, 3 unknown. |
| `ContactsListID` | query | `integer` | no | Only the campaigns sent to this contact list. |

Returns `{ Data: { ID: integer; Subject?: string; Status?: integer; CampaignType?: integer; ListID?: integer; FromEmail?: string; CreatedAt?: string; SendStartAt?: string }[] }`.

### `api.campaigns.get(…)`

`GET /v3/REST/campaign/{campaign_ID}` · [docs](<https://dev.mailjet.com/openapi/openapi-mailjet/campaigns/get_v3_campaign_id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `campaign_ID` | path | `integer` | yes |

Returns `{ Data: { ID: integer; Subject?: string; Status?: integer; CampaignType?: integer; ListID?: integer; FromEmail?: string; CreatedAt?: string; SendStartAt?: string }[] }` (or `null` on 404).

## Webhook

HTTP Basic: `authorization` is `Basic ` + base64(`user:password`).

Webhook endpoint: `<baseUrl>/webhooks/mailjet`.
