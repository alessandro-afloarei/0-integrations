# GetResponse

Generated from [`src/catalogue/getresponse.ts`](../../src/catalogue/getresponse.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `getresponse`, imported from `0-integrations/catalogue/getresponse`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://apidocs.getresponse.com/v3/authentication
- Base URL: `https://api.getresponse.com/v3`

## Sign-in

### OAuth 2

The person consents at `https://app.getresponse.com/oauth2_authorize.html`; the code is exchanged at `https://api.getresponse.com/v3/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | Find it at https://app.getresponse.com/api. GetResponse calls the API key its primary method, to be used in most cases. An API key unused for 90 days expires. |

- Scopes asked: —.
- Refresh: a grant with a refresh token is refreshed at `https://api.getresponse.com/v3/token`.
- Revoke: none declared.

```ts
import { getresponse } from '0-integrations/catalogue/getresponse';

// In integrations({ ... }):
entries: [getresponse],
oauth: { getresponse: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/getresponse; the person starts with a form posted to https://app.example.com/api/integrations/connect/getresponse.
const api = await app.open(getresponse, connectionId, owner);
const answer = await api?.campaigns.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | Find it at https://app.getresponse.com/api. GetResponse calls the API key its primary method, to be used in most cases. An API key unused for 90 days expires. |

```ts
import { getresponse } from '0-integrations/catalogue/getresponse';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(getresponse, 'key')],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/getresponse.
const api = await app.open(getresponse, connectionId, owner);
const answer = await api?.campaigns.list();
```

## Operations

A key ending in `?` may be missing or null.

### `campaigns.list`

`GET /campaigns` · [docs](https://apireference.getresponse.com/#operation/getCampaignList)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query[name]` | query | a string | no |  |
| `perPage` | query | an integer | no | Results a page, 100 by default. |

Returns a list, each an object with `campaignId` (a string), `name?` (a string), `languageCode?` (a string), `isDefault?` (any JSON value), `createdOn?` (a string), `href?` (a string).

Paged (`page`): a walk reads each answer.

### `contacts.list`

`GET /contacts` · [docs](https://apireference.getresponse.com/#operation/getContactList)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query[email]` | query | a string | no | Contacts by email (a like match unless additionalFlags is exactMatch). |
| `query[campaignId]` | query | a string | no | Contacts of one campaign (contact list). |
| `additionalFlags` | query | a string | no | exactMatch matches the email and name given exactly. |
| `perPage` | query | an integer | no | Results a page, 100 by default. |

Returns a list, each an object with `contactId` (a string), `email` (a string), `name?` (a string), `campaign?` (an object with `campaignId` (a string), `name?` (a string)), `origin?` (a string), `createdOn?` (a string), `changedOn?` (a string), `href` (a string).

Paged (`page`): a walk reads each answer.

### `contacts.get`

`GET /contacts/{contactId}` · [docs](https://apireference.getresponse.com/#operation/getContactById)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contactId` | path | a string | yes |  |

Returns an object with `contactId` (a string), `email` (a string), `name?` (a string), `campaign?` (an object with `campaignId` (a string), `name?` (a string)), `origin?` (a string), `createdOn?` (a string), `changedOn?` (a string), `href` (a string), or null when it is not found.

### `contacts.create`

`POST /contacts` · [docs](https://apireference.getresponse.com/#operation/createContact)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | a string | yes |  |
| `campaign` | body | an object with `campaignId` (a string) | yes | The campaign (contact list) to add the contact to. |
| `name` | body | a string | no |  |
| `dayOfCycle` | body | a string, or null | no | null: "the contacts is not in the cycle", so its autoresponders send nothing; a day number (as a string, "42") places the contact on that day of the autoresponder cycle, whose messages then email it. |

Returns the answer as the provider sends it: the entry declares no shape.

### `contacts.update`

`POST /contacts/{contactId}` · [docs](https://apireference.getresponse.com/#operation/updateContact)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contactId` | path | a string | yes |  |
| `name` | body | a string | no |  |
| `note` | body | a string | no |  |
| `dayOfCycle` | body | a string, or null | no | null: "the contacts is not in the cycle", so its autoresponders send nothing; a day number (as a string, "42") places the contact on that day of the autoresponder cycle, whose messages then email it. |
| `campaign` | body | an object with `campaignId` (a string) | no | "the contact will be moved from the original campaign (list) to the new campaign (list)", with its activity history and statistics; no page says what a move does for a contact who unsubscribed. |

Returns an object with `contactId` (a string), `email` (a string), `name?` (a string), `campaign?` (an object with `campaignId` (a string), `name?` (a string)), `origin?` (a string), `createdOn?` (a string), `changedOn?` (a string), `href` (a string).

### `newsletters.list`

`GET /newsletters` · [docs](https://apireference.getresponse.com/#operation/getNewsletterList)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query[campaignId]` | query | a string | no |  |
| `perPage` | query | an integer | no | Results a page, 100 by default. |

Returns a list, each an object with `newsletterId` (a string), `href` (a string), `name?` (a string), `subject?` (a string), `type?` (a string), `status?` (any JSON value), `sendOn?` (a string), `createdOn?` (a string).

Paged (`page`): a walk reads each answer.

### `newsletters.get`

`GET /newsletters/{newsletterId}` · [docs](https://apireference.getresponse.com/#operation/getNewsletter)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `newsletterId` | path | a string | yes |  |

Returns an object with `newsletterId` (a string), `href` (a string), `name?` (a string), `subject?` (a string), `type?` (a string), `status?` (any JSON value), `sendOn?` (a string), `createdOn?` (a string), or null when it is not found.
