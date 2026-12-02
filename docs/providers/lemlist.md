# lemlist

Generated from [`src/catalogue/lemlist.ts`](../../src/catalogue/lemlist.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `lemlist`, imported from `0-integrations/catalogue/lemlist`
- Categories: sales
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.lemlist.com/api-reference/getting-started/authentication
- Base URL: `https://api.lemlist.com/api`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | Under Settings, then Integrations: Generate a new API key. A key belongs to one lemlist account (team). Creating a contact or a lead needs the "Create contacts" permission on the key's user, and "Create companies" when the lead's company is not in lemlist yet. |

```ts
import { lemlist } from '0-integrations/catalogue/lemlist';

// In integrations({ ... }):
entries: [lemlist],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/lemlist.
const api = await app.open(lemlist, connectionId, owner);
const answer = await api?.campaigns.list();
```

## Operations

A key ending in `?` may be missing or null.

### `campaigns.list`

`GET /campaigns?version=v2` · [docs](https://developer.lemlist.com/api-reference/endpoints/campaigns/get-many-campaigns)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | At most 100, 100 by default. |
| `offset` | query | an integer | no | Offset from the start; the list answers one page each call. |

Returns a list, each an object with `_id` (a string), `name?` (a string), `status?` (a string), `createdBy?` (a string), `createdAt?` (a string).

### `contacts.list`

`GET /v2/contacts` · [docs](https://developer.lemlist.com/api-reference/endpoints/contacts/get-many-contacts-v2)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 1 to 500, 100 by default; limit plus offset at most 10,000. |

Returns an object with `data` (a list, each an object with `_id` (a string), `fullName?` (a string), `email?` (a string), `linkedinUrl?` (a string), `ownerId?` (a string), `createdAt?` (a string)).

Paged (`offset`): a walk reads the records at `data`.

### `contacts.get`

`GET /contacts/{idOrEmail}` · [docs](https://developer.lemlist.com/api-reference/endpoints/contacts/get-contact)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `idOrEmail` | path | a string | yes |  |

Returns an object with `_id` (a string), `fullName?` (a string), `email?` (a string), `linkedinUrl?` (a string), `ownerId?` (a string), `createdAt?` (a string), or null when it is not found.

### `contacts.create`

`POST /contacts` · [docs](https://developer.lemlist.com/api-reference/endpoints/contacts/upsert-contact)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `firstName` | body | a string | no |  |
| `lastName` | body | a string | no |  |
| `jobTitle` | body | a string | no |  |
| `linkedinUrl` | body | a string | no | The LinkedIn profile URL. |
| `phone` | body | a string | no |  |
| `companyDomain` | body | a string | no |  |
| `email` | body | a string | no | The primary email, the main unique key. |
| `linkedinUrlSalesNav` | body | a string | no | The LinkedIn Sales Navigator profile URL. |

Give every argument of at least one set: `email`; or `linkedinUrl`; or `linkedinUrlSalesNav`.

Returns an object with `success?` (a boolean), `data` (an object with `_id` (a string), `ownerId?` (a string), `createdAt?` (a string), `created?` (a boolean), `updated?` (a boolean)).

### `contacts.update`

`POST /contacts` · [docs](https://developer.lemlist.com/api-reference/endpoints/contacts/upsert-contact)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contactId` | body | a string | yes |  |
| `email` | body | a string | no |  |
| `firstName` | body | a string | no |  |
| `lastName` | body | a string | no |  |
| `jobTitle` | body | a string | no |  |
| `linkedinUrl` | body | a string | no |  |
| `phone` | body | a string | no |  |
| `companyDomain` | body | a string | no |  |

Returns an object with `success?` (a boolean), `data` (an object with `_id` (a string), `ownerId?` (a string), `createdAt?` (a string), `created?` (a boolean), `updated?` (a boolean)).

### `leads.create`

`POST /campaigns/{campaignId}/leads/` · [docs](https://developer.lemlist.com/api-reference/endpoints/leads/create-lead-in-campaign)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `campaignId` | path | a string | yes |  |
| `email` | body | a string | no |  |
| `firstName` | body | a string | no |  |
| `lastName` | body | a string | no |  |
| `companyName` | body | a string | no |  |
| `jobTitle` | body | a string | no |  |
| `linkedinUrl` | body | a string | no |  |

Returns an object with `_id` (a string), `contactId?` (a string), `campaignId?` (a string), `email?` (a string), `isPaused?` (a boolean).
