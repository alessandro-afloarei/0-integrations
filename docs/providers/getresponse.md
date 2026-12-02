# GetResponse

Generated from [`src/catalogue/getresponse.ts`](../../src/catalogue/getresponse.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://apidocs.getresponse.com/v3/authentication>
- Id: `getresponse`, imported from `0-integrations/catalogue/getresponse`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.getresponse.com/v3`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.getresponse` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://app.getresponse.com/oauth2_authorize.html`; the code is exchanged at `https://api.getresponse.com/v3/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/getresponse`.
- Scopes asked: none.
- Refresh: a grant with a refresh token is refreshed at `https://api.getresponse.com/v3/token`.
- Revoke: none declared.

### Key

Offered in place of the first sign-in by `signInWith(getresponse, 'key')` in `entries`.

The person enters a key, sent on every call in the `x-auth-token` header as `api-key {apiKey}`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | Find it at https://app.getresponse.com/api. GetResponse calls the API key its primary method, to be used in most cases. An API key unused for 90 days expires. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.campaigns.list(…)`

`GET /campaigns` · [docs](<https://apireference.getresponse.com/#operation/getCampaignList>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query[name]` | query | a string | no |  |
| `perPage` | query | an integer | no | Results a page, 100 by default. |

Yields each record: an object with `campaignId` (a string), `name?` (a string), `languageCode?` (a string), `isDefault?` (any JSON value), `createdOn?` (a string), `href?` (a string).

Paged (`page`), read with `for await`.

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://apireference.getresponse.com/#operation/getContactList>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query[email]` | query | a string | no | Contacts by email (a like match unless additionalFlags is exactMatch). |
| `query[campaignId]` | query | a string | no | Contacts of one campaign (contact list). |
| `additionalFlags` | query | a string | no | exactMatch matches the email and name given exactly. |
| `perPage` | query | an integer | no | Results a page, 100 by default. |

Yields each record: an object with `contactId` (a string), `email` (a string), `name?` (a string), `campaign?` (an object with `campaignId` (a string), `name?` (a string)), `origin?` (a string), `createdOn?` (a string), `changedOn?` (a string), `href` (a string).

Paged (`page`), read with `for await`.

### `api.contacts.get(…)`

`GET /contacts/{contactId}` · [docs](<https://apireference.getresponse.com/#operation/getContactById>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contactId` | path | a string | yes |  |

Returns an object with `contactId` (a string), `email` (a string), `name?` (a string), `campaign?` (an object with `campaignId` (a string), `name?` (a string)), `origin?` (a string), `createdOn?` (a string), `changedOn?` (a string), `href` (a string), or `null` when it is not found.

### `api.contacts.create(…)`

`POST /contacts` · [docs](<https://apireference.getresponse.com/#operation/createContact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | a string | yes |  |
| `campaign` | body | an object with `campaignId` (a string) | yes | The campaign (contact list) to add the contact to. |
| `name` | body | a string | no |  |
| `dayOfCycle` | body | a string, or null | no | null: "the contacts is not in the cycle", so its autoresponders send nothing; a day number (as a string, "42") places the contact on that day of the autoresponder cycle, whose messages then email it. |

Returns the answer as the provider sends it, or `null` when it is empty.

### `api.contacts.update(…)`

`POST /contacts/{contactId}` · [docs](<https://apireference.getresponse.com/#operation/updateContact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contactId` | path | a string | yes |  |
| `name` | body | a string | no |  |
| `note` | body | a string | no |  |
| `dayOfCycle` | body | a string, or null | no | null: "the contacts is not in the cycle", so its autoresponders send nothing; a day number (as a string, "42") places the contact on that day of the autoresponder cycle, whose messages then email it. |
| `campaign` | body | an object with `campaignId` (a string) | no | "the contact will be moved from the original campaign (list) to the new campaign (list)", with its activity history and statistics; no page says what a move does for a contact who unsubscribed. |

Returns an object with `contactId` (a string), `email` (a string), `name?` (a string), `campaign?` (an object with `campaignId` (a string), `name?` (a string)), `origin?` (a string), `createdOn?` (a string), `changedOn?` (a string), `href` (a string).

### `api.newsletters.list(…)`

`GET /newsletters` · [docs](<https://apireference.getresponse.com/#operation/getNewsletterList>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query[campaignId]` | query | a string | no |  |
| `perPage` | query | an integer | no | Results a page, 100 by default. |

Yields each record: an object with `newsletterId` (a string), `href` (a string), `name?` (a string), `subject?` (a string), `type?` (a string), `status?` (any JSON value), `sendOn?` (a string), `createdOn?` (a string).

Paged (`page`), read with `for await`.

### `api.newsletters.get(…)`

`GET /newsletters/{newsletterId}` · [docs](<https://apireference.getresponse.com/#operation/getNewsletter>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `newsletterId` | path | a string | yes |  |

Returns an object with `newsletterId` (a string), `href` (a string), `name?` (a string), `subject?` (a string), `type?` (a string), `status?` (any JSON value), `sendOn?` (a string), `createdOn?` (a string), or `null` when it is not found.
