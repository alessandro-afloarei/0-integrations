# lemlist

Generated from [`src/catalogue/lemlist.ts`](../../src/catalogue/lemlist.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.lemlist.com/api-reference/getting-started/authentication>
- Import: `import { lemlist } from '0-integrations/catalogue/lemlist'`
- Categories: sales
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.lemlist.com/api`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, an empty user and password `{apiKey}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | Under Settings, then Integrations: Generate a new API key. A key belongs to one lemlist account (team). Creating a contact or a lead needs the "Create contacts" permission on the key's user, and "Create companies" when the lead's company is not in lemlist yet. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.campaigns.list(…)`

`GET /campaigns?version=v2` · [docs](<https://developer.lemlist.com/api-reference/endpoints/campaigns/get-many-campaigns>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | At most 100, 100 by default. |
| `offset` | query | `integer` | no | Offset from the start; the list answers one page each call. |

Returns `{ _id: string; name?: string; status?: string; createdBy?: string; createdAt?: string }[]`.

### `api.contacts.list(…)`

`GET /v2/contacts` · [docs](<https://developer.lemlist.com/api-reference/endpoints/contacts/get-many-contacts-v2>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 1 to 500, 100 by default; limit plus offset at most 10,000. |

Yields `{ _id: string; fullName?: string; email?: string; linkedinUrl?: string; ownerId?: string; createdAt?: string }`.

Paged (`offset`), read with `for await`.

### `api.contacts.get(…)`

`GET /contacts/{idOrEmail}` · [docs](<https://developer.lemlist.com/api-reference/endpoints/contacts/get-contact>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `idOrEmail` | path | `string` | yes |

Returns `{ _id: string; fullName?: string; email?: string; linkedinUrl?: string; ownerId?: string; createdAt?: string }` (or `null` on 404).

### `api.contacts.create(…)`

`POST /contacts` · [docs](<https://developer.lemlist.com/api-reference/endpoints/contacts/upsert-contact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `firstName` | body | `string` | no |  |
| `lastName` | body | `string` | no |  |
| `jobTitle` | body | `string` | no |  |
| `linkedinUrl` | body | `string` | no | The LinkedIn profile URL. |
| `phone` | body | `string` | no |  |
| `companyDomain` | body | `string` | no |  |
| `email` | body | `string` | no | The primary email, the main unique key. |
| `linkedinUrlSalesNav` | body | `string` | no | The LinkedIn Sales Navigator profile URL. |

Require at least one set: `email`; or `linkedinUrl`; or `linkedinUrlSalesNav`.

Returns `{ success?: boolean; data: { _id: string; ownerId?: string; createdAt?: string; created?: boolean; updated?: boolean } }`.

### `api.contacts.update(…)`

`POST /contacts` · [docs](<https://developer.lemlist.com/api-reference/endpoints/contacts/upsert-contact>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `contactId` | body | `string` | yes |
| `email` | body | `string` | no |
| `firstName` | body | `string` | no |
| `lastName` | body | `string` | no |
| `jobTitle` | body | `string` | no |
| `linkedinUrl` | body | `string` | no |
| `phone` | body | `string` | no |
| `companyDomain` | body | `string` | no |

Returns `{ success?: boolean; data: { _id: string; ownerId?: string; createdAt?: string; created?: boolean; updated?: boolean } }`.

### `api.leads.create(…)`

`POST /campaigns/{campaignId}/leads/` · [docs](<https://developer.lemlist.com/api-reference/endpoints/leads/create-lead-in-campaign>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `campaignId` | path | `string` | yes |
| `email` | body | `string` | no |
| `firstName` | body | `string` | no |
| `lastName` | body | `string` | no |
| `companyName` | body | `string` | no |
| `jobTitle` | body | `string` | no |
| `linkedinUrl` | body | `string` | no |

Returns `{ _id: string; contactId?: string; campaignId?: string; email?: string; isPaused?: boolean }`.
