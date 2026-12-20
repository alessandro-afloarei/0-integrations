# GetResponse

Generated from [`src/catalogue/getresponse.ts`](../../src/catalogue/getresponse.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://apidocs.getresponse.com/v3/authentication>
- Import: `import { getresponse } from '0-integrations/catalogue/getresponse'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.getresponse.com/v3`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.getresponse` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://app.getresponse.com/oauth2_authorize.html`; the code is exchanged at `https://api.getresponse.com/v3/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/getresponse`.
- Scopes: none.
- Refresh: `https://api.getresponse.com/v3/token`.
- Revoke: none declared.

### Key

Use `signInWith(getresponse, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call in the `x-auth-token` header as `api-key {apiKey}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | Find it at https://app.getresponse.com/api. GetResponse calls the API key its primary method, to be used in most cases. An API key unused for 90 days expires. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.campaigns.list(…)`

`GET /campaigns` · [docs](<https://apireference.getresponse.com/#operation/getCampaignList>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query[name]` | query | `string` | no |  |
| `perPage` | query | `integer` | no | Results a page, 100 by default. |

Yields `{ campaignId: string; name?: string; languageCode?: string; isDefault?: unknown; createdOn?: string; href?: string }`.

Paged (`page`), read with `for await`.

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://apireference.getresponse.com/#operation/getContactList>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query[email]` | query | `string` | no | Contacts by email (a like match unless additionalFlags is exactMatch). |
| `query[campaignId]` | query | `string` | no | Contacts of one campaign (contact list). |
| `additionalFlags` | query | `string` | no | exactMatch matches the email and name given exactly. |
| `perPage` | query | `integer` | no | Results a page, 100 by default. |

Yields `{ contactId: string; email: string; name?: string; campaign?: { campaignId: string; name?: string }; origin?: string; createdOn?: string; changedOn?: string; href: string }`.

Paged (`page`), read with `for await`.

### `api.contacts.get(…)`

`GET /contacts/{contactId}` · [docs](<https://apireference.getresponse.com/#operation/getContactById>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `contactId` | path | `string` | yes |

Returns `{ contactId: string; email: string; name?: string; campaign?: { campaignId: string; name?: string }; origin?: string; createdOn?: string; changedOn?: string; href: string }` (or `null` on 404).

### `api.contacts.create(…)`

`POST /contacts` · [docs](<https://apireference.getresponse.com/#operation/createContact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | `string` | yes |  |
| `campaign` | body | `{ campaignId: string }` | yes | The campaign (contact list) to add the contact to. |
| `name` | body | `string` | no |  |
| `dayOfCycle` | body | `string` or `null` | no | null: "the contacts is not in the cycle", so its autoresponders send nothing; a day number (as a string, "42") places the contact on that day of the autoresponder cycle, whose messages then email it. |

Returns provider response as-is (or `null` when empty).

### `api.contacts.update(…)`

`POST /contacts/{contactId}` · [docs](<https://apireference.getresponse.com/#operation/updateContact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contactId` | path | `string` | yes |  |
| `name` | body | `string` | no |  |
| `note` | body | `string` | no |  |
| `dayOfCycle` | body | `string` or `null` | no | null: "the contacts is not in the cycle", so its autoresponders send nothing; a day number (as a string, "42") places the contact on that day of the autoresponder cycle, whose messages then email it. |
| `campaign` | body | `{ campaignId: string }` | no | "the contact will be moved from the original campaign (list) to the new campaign (list)", with its activity history and statistics; no page says what a move does for a contact who unsubscribed. |

Returns `{ contactId: string; email: string; name?: string; campaign?: { campaignId: string; name?: string }; origin?: string; createdOn?: string; changedOn?: string; href: string }`.

### `api.newsletters.list(…)`

`GET /newsletters` · [docs](<https://apireference.getresponse.com/#operation/getNewsletterList>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query[campaignId]` | query | `string` | no |  |
| `perPage` | query | `integer` | no | Results a page, 100 by default. |

Yields `{ newsletterId: string; href: string; name?: string; subject?: string; type?: string; status?: unknown; sendOn?: string; createdOn?: string }`.

Paged (`page`), read with `for await`.

### `api.newsletters.get(…)`

`GET /newsletters/{newsletterId}` · [docs](<https://apireference.getresponse.com/#operation/getNewsletter>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `newsletterId` | path | `string` | yes |

Returns `{ newsletterId: string; href: string; name?: string; subject?: string; type?: string; status?: unknown; sendOn?: string; createdOn?: string }` (or `null` on 404).
