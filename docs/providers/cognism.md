# Cognism

Generated from [`src/catalogue/cognism.ts`](../../src/catalogue/cognism.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `cognism`, imported from `0-integrations/catalogue/cognism`
- Categories: sales
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.cognism.com/#authentication
- Base URL: `https://app.cognism.com/api/search`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | Assigned by Cognism, or made in Cognism Prospector or Refresh; it lives six months, and the API cannot be used until Cognism Support has set up its entitlements. Searches and enrichments count against the account's preview limit, which its credits set. |

```ts
import { cognism } from '0-integrations/catalogue/cognism';

// In integrations({ ... }):
entries: [cognism],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/cognism.
const api = await app.open(cognism, connectionId, owner);
const answer = await api?.contacts.search();
```

## Operations

A key ending in `?` may be missing or null.

### `contacts.search`

`POST /contact/search` · [docs](https://developers.cognism.com/#6c453b29-38c4-4037-8c09-7ba084bb3b7f)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `indexSize` | query | an integer | no | Records per call, 20 to 100. |
| `lastReturnedKey` | query | a string | no | The previous answer's `lastReturnedKey`, for the next page. |
| `fullName` | body | a string | no |  |
| `firstName` | body | a string | no |  |
| `lastName` | body | a string | no |  |
| `jobTitles` | body | a list, each a string | no |  |
| `linkedinUrl` | body | a string | no |  |

Returns an object with `lastReturnedKey?` (a string), `totalResults?` (an integer), `results` (a list, each an object with `id` (a string), `fullName?` (a string), `firstName?` (a string), `lastName?` (a string), `jobTitle?` (a string), `redeemId?` (a string), `account?` (an object with `id?` (a string), `name?` (a string))).

### `contacts.get`

`POST /contact/enrich` · [docs](https://developers.cognism.com/#157c4853-80fc-4f50-a538-8d92bda2cc57)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | a string | no | The contact's email. |
| `sha256` | body | a string | no | The email's hash, in hexadecimal. |
| `linkedinUrl` | body | a string | no | The contact's LinkedIn URL. |

Returns an object with `matchScore?` (a number), `results?` (a list, each an object with `id` (a string), `fullName?` (a string), `firstName?` (a string), `lastName?` (a string), `jobTitle?` (a string), `redeemId?` (a string), `account?` (an object with `id?` (a string), `name?` (a string))).

### `accounts.search`

`POST /account/search` · [docs](https://developers.cognism.com/#daadfd7c-19ce-4bb2-84f0-ba731397e1da)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `indexSize` | query | an integer | no | Records per call, 20 to 100. |
| `lastReturnedKey` | query | a string | no | The previous answer's `lastReturnedKey`, for the next page. |
| `names` | body | a list, each a string | no |  |
| `domains` | body | a list, each a string | no |  |

Returns an object with `lastReturnedKey?` (a string), `totalResults?` (an integer), `results` (a list, each an object with `id` (a string), `name?` (a string)).

### `accounts.get`

`POST /account/enrich` · [docs](https://developers.cognism.com/#fd0486ff-1d47-4e8f-84d7-cb15a8c8a9b4)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `website` | body | a string | no | The account's website. |
| `domain` | body | a string | no | The account's domain. |
| `linkedinUrl` | body | a string | no | The account's LinkedIn URL. |

Returns an object with `matchScore?` (a number), `results?` (a list, each an object with `id` (a string), `name?` (a string)).
