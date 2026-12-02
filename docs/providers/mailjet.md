# Mailjet

Generated from [`src/catalogue/mailjet.ts`](../../src/catalogue/mailjet.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `mailjet`, imported from `0-integrations/catalogue/mailjet`
- Categories: marketing, mail
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://dev.mailjet.com/openapi/openapi-mailjet/settings/get_v3_user
- Base URL: `https://{apiHost}`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Mailjet host | the person | `api.mailjet.com` | `api.mailjet.com`, `api.us.mailjet.com` | api.mailjet.com, or api.us.mailjet.com for an account moved to Mailjet's US architecture. |
| `publicKey` | Public API key | the person |  |  |  |
| `privateKey` | Private API key | the person, secret |  |  | For your own Mailjet account: both keys are under Account Settings, then API Keys. A send must come from an active sender, and every email counts toward the plan (Free: 6,000 a month, 200 a day). |

```ts
import { mailjet } from '0-integrations/catalogue/mailjet';

// In integrations({ ... }):
entries: [mailjet],

// The person's form posts { secret: { privateKey }, values: { apiHost, publicKey } } to https://app.example.com/api/integrations/connect/mailjet.
const api = await app.open(mailjet, connectionId, owner);
const answer = await api?.messages.list();
```

## Operations

A key ending in `?` may be missing or null.

### `messages.list`

`GET /v3/REST/message` · [docs](https://dev.mailjet.com/openapi/openapi-mailjet/messages/get_v3_message)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `Limit` | query | an integer | no | 10 by default, at most 1000. |
| `ShowSubject` | query | a boolean | no | True to read each message's Subject. |
| `ShowContactAlt` | query | a boolean | no | True to read each recipient's address as ContactAlt. |

Returns an object with `Data` (a list, each an object with `ID` (an integer), `UUID?` (a string), `Status?` (a string), `ArrivedAt?` (a string), `Subject?` (a string), `ContactAlt?` (a string), `SenderID?` (an integer), `ContactID?` (an integer)).

Paged (`offset`): a walk reads the records at `Data`.

### `messages.get`

`GET /v3/REST/message/{message_ID}` · [docs](https://dev.mailjet.com/openapi/openapi-mailjet/messages/get_v3_message_id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `message_ID` | path | an integer | yes |  |

Returns an object with `Data` (a list, each an object with `ID` (an integer), `UUID?` (a string), `Status?` (a string), `ArrivedAt?` (a string), `Subject?` (a string), `ContactAlt?` (a string), `SenderID?` (an integer), `ContactID?` (an integer)), or null when it is not found.

### `dns.list`

`GET /v3/REST/dns` · [docs](https://dev.mailjet.com/openapi/openapi-mailjet/sender-addresses-and-domains/get_v3_dns)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `Limit` | query | an integer | no | 10 by default, at most 1000. |

Returns an object with `Data` (a list, each an object with `ID` (an integer), `Domain?` (a string), `DKIMStatus?` (a string), `SPFStatus?` (a string), `LastCheckAt?` (a string), `IsCheckInProgress?` (a boolean)).

Paged (`offset`): a walk reads the records at `Data`.

### `messages.create`

`POST /v3.1/send` · [docs](https://dev.mailjet.com/openapi/openapi-mailjet/send-emails/postsendv31)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `Messages` | body | a list, each an object with `From` (an object with `Email` (a string), `Name?` (a string)), `To` (a list, each an object with `Email` (a string), `Name?` (a string)), `Subject?` (a string), `TextPart?` (a string), `HTMLPart?` (a string) | yes | At most 50 messages; each needs a TextPart or an HTMLPart. |

Returns an object with `Messages?` (a list, each an object with `Status?` (a string), `To?` (a list, each an object with `Email?` (a string), `MessageUUID?` (a string), `MessageID?` (an integer))).

### `contactLists.list`

`GET /v3/REST/contactslist` · [docs](https://dev.mailjet.com/openapi/openapi-mailjet/contacts/get_v3_contactslist)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `Limit` | query | an integer | no | 10 by default, at most 1000. |
| `Name` | query | a string | no |  |
| `IsDeleted` | query | a boolean | no |  |

Returns an object with `Data` (a list, each an object with `ID` (an integer), `Name?` (a string), `SubscriberCount?` (an integer), `IsDeleted?` (a boolean), `CreatedAt?` (a string), `Address?` (a string)).

Paged (`offset`): a walk reads the records at `Data`.

### `contacts.list`

`GET /v3/REST/contact` · [docs](https://dev.mailjet.com/openapi/openapi-mailjet/contacts/get_v3_contact)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `Limit` | query | an integer | no | 10 by default, at most 1000. |
| `ContactsList` | query | an integer | no | Only the contacts of this contact list. |
| `IsExcludedFromCampaigns` | query | a boolean | no |  |

Returns an object with `Data` (a list, each an object with `ID` (an integer), `Email?` (a string), `Name?` (a string), `IsExcludedFromCampaigns?` (a boolean), `IsOptInPending?` (a boolean), `CreatedAt?` (a string), `LastUpdateAt?` (a string), `UnsubscribedAt?` (a string)).

Paged (`offset`): a walk reads the records at `Data`.

### `contacts.get`

`GET /v3/REST/contact/{contact_ID}` · [docs](https://dev.mailjet.com/openapi/openapi-mailjet/contacts/get_v3_contact_id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contact_ID` | path | a string | yes | The contact's ID (as text) or its email address. |

Returns an object with `Data` (a list, each an object with `ID` (an integer), `Email?` (a string), `Name?` (a string), `IsExcludedFromCampaigns?` (a boolean), `IsOptInPending?` (a boolean), `CreatedAt?` (a string), `LastUpdateAt?` (a string), `UnsubscribedAt?` (a string)), or null when it is not found.

### `contacts.create`

`POST /v3/REST/contact` · [docs](https://dev.mailjet.com/openapi/openapi-mailjet/contacts/post_v3_contact)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `Email` | body | a string | yes | Not already a contact of the account. |
| `Name` | body | a string | no |  |
| `IsExcludedFromCampaigns` | body | a boolean | no | True keeps the contact from every marketing email; false takes it off that exclusion list. No page says whether false re-subscribes a contact who unsubscribed. |

Returns an object with `Data` (a list, each an object with `ID` (an integer), `Email?` (a string), `Name?` (a string), `IsExcludedFromCampaigns?` (a boolean), `IsOptInPending?` (a boolean), `CreatedAt?` (a string), `LastUpdateAt?` (a string), `UnsubscribedAt?` (a string)).

### `contacts.update`

`PUT /v3/REST/contact/{contact_ID}` · [docs](https://dev.mailjet.com/openapi/openapi-mailjet/contacts/put_v3_contact_id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contact_ID` | path | a string | yes | The contact's ID (as text) or its email address. |
| `Name` | body | a string | no |  |
| `IsExcludedFromCampaigns` | body | a boolean | no | True keeps the contact from every marketing email; false takes it off that exclusion list. No page says whether false re-subscribes a contact who unsubscribed. |

Returns an object with `Data` (a list, each an object with `ID` (an integer), `Email?` (a string), `Name?` (a string), `IsExcludedFromCampaigns?` (a boolean), `IsOptInPending?` (a boolean), `CreatedAt?` (a string), `LastUpdateAt?` (a string), `UnsubscribedAt?` (a string)).

### `campaigns.list`

`GET /v3/REST/campaign` · [docs](https://dev.mailjet.com/openapi/openapi-mailjet/campaigns/get_v3_campaign)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `Limit` | query | an integer | no | 10 by default, at most 1000. |
| `Offset` | query | an integer | no | The index of the first campaign, 0 by default. |
| `FromTS` | query | a string | no | Campaigns sent after this time (Unix or RFC 3339). With no query parameter, only the campaigns sent since 00:00 UTC today are answered. |
| `FromType` | query | an integer | no | 1 transactional, 2 marketing, 3 unknown. |
| `ContactsListID` | query | an integer | no | Only the campaigns sent to this contact list. |

Returns an object with `Data` (a list, each an object with `ID` (an integer), `Subject?` (a string), `Status?` (an integer), `CampaignType?` (an integer), `ListID?` (an integer), `FromEmail?` (a string), `CreatedAt?` (a string), `SendStartAt?` (a string)).

### `campaigns.get`

`GET /v3/REST/campaign/{campaign_ID}` · [docs](https://dev.mailjet.com/openapi/openapi-mailjet/campaigns/get_v3_campaign_id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `campaign_ID` | path | an integer | yes |  |

Returns an object with `Data` (a list, each an object with `ID` (an integer), `Subject?` (a string), `Status?` (an integer), `CampaignType?` (an integer), `ListID?` (an integer), `FromEmail?` (a string), `CreatedAt?` (a string), `SendStartAt?` (a string)), or null when it is not found.

## Webhook

HTTP Basic: `authorization` holds the secret, `user:password`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/mailjet` once `webhooks: { secrets: { mailjet: secret } }` holds the secret.
