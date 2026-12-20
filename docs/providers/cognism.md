# Cognism

Generated from [`src/catalogue/cognism.ts`](../../src/catalogue/cognism.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.cognism.com/#authentication>
- Import: `import { cognism } from '0-integrations/catalogue/cognism'`
- Categories: sales
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://app.cognism.com/api/search`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | Assigned by Cognism, or made in Cognism Prospector or Refresh; it lives six months, and the API cannot be used until Cognism Support has set up its entitlements. Searches and enrichments count against the account's preview limit, which its credits set. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.contacts.search(…)`

`POST /contact/search` · [docs](<https://developers.cognism.com/#6c453b29-38c4-4037-8c09-7ba084bb3b7f>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `indexSize` | query | `integer` | no | Records per call, 20 to 100. |
| `lastReturnedKey` | query | `string` | no | The previous answer's `lastReturnedKey`, for the next page. |
| `fullName` | body | `string` | no |  |
| `firstName` | body | `string` | no |  |
| `lastName` | body | `string` | no |  |
| `jobTitles` | body | `string[]` | no |  |
| `linkedinUrl` | body | `string` | no |  |

Returns `{ lastReturnedKey?: string; totalResults?: integer; results: { id: string; fullName?: string; firstName?: string; lastName?: string; jobTitle?: string; redeemId?: string; account?: { id?: string; name?: string } }[] }`.

### `api.contacts.get(…)`

`POST /contact/enrich` · [docs](<https://developers.cognism.com/#157c4853-80fc-4f50-a538-8d92bda2cc57>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | `string` | no | The contact's email. |
| `sha256` | body | `string` | no | The email's hash, in hexadecimal. |
| `linkedinUrl` | body | `string` | no | The contact's LinkedIn URL. |

Returns `{ matchScore?: number; results?: { id: string; fullName?: string; firstName?: string; lastName?: string; jobTitle?: string; redeemId?: string; account?: { id?: string; name?: string } }[] }`.

### `api.accounts.search(…)`

`POST /account/search` · [docs](<https://developers.cognism.com/#daadfd7c-19ce-4bb2-84f0-ba731397e1da>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `indexSize` | query | `integer` | no | Records per call, 20 to 100. |
| `lastReturnedKey` | query | `string` | no | The previous answer's `lastReturnedKey`, for the next page. |
| `names` | body | `string[]` | no |  |
| `domains` | body | `string[]` | no |  |

Returns `{ lastReturnedKey?: string; totalResults?: integer; results: { id: string; name?: string }[] }`.

### `api.accounts.get(…)`

`POST /account/enrich` · [docs](<https://developers.cognism.com/#fd0486ff-1d47-4e8f-84d7-cb15a8c8a9b4>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `website` | body | `string` | no | The account's website. |
| `domain` | body | `string` | no | The account's domain. |
| `linkedinUrl` | body | `string` | no | The account's LinkedIn URL. |

Returns `{ matchScore?: number; results?: { id: string; name?: string }[] }`.
