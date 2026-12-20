# Snov.io

Generated from [`src/catalogue/snovio.ts`](../../src/catalogue/snovio.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://snov.io/api#Authentification>
- Import: `import { snovio } from '0-integrations/catalogue/snovio'`
- Categories: sales
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.snov.io`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### Token

Credentials are posted to `https://api.snov.io/v1/oauth/access_token` for a short-lived token, sent as a Bearer token in `authorization` and renewed on expiry or 401; nothing is revoked.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `clientId` | Client ID | the user | Your id, in your account settings under API. |
| `clientSecret` | Client secret | the user, secret | Your secret key, in your account settings under API. The API is on paid plans; a free plan asks Snov.io for test access. The pair has no scopes: it can also spend the account's credits, create, start, pause and delete campaigns, set a recipient's status in a campaign, connect, warm up and delete sender accounts, and add to and change prospect lists and do-not-email lists. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.campaigns.list(…)`

`GET /v1/get-user-campaigns` · [docs](<https://snov.io/api#UserCampaigns>)

Returns `{ id: integer; campaign?: string; list_id?: integer; status?: string; created_at?: integer; updated_at?: integer; started_at?: integer }[]`.

### `api.lists.list(…)`

`GET /v1/get-user-lists` · [docs](<https://snov.io/api#UserLists>)

Returns `{ id: integer; name?: string; contacts?: integer; isDeleted?: boolean }[]`.

### `api.prospects.list(…)`

`POST /v1/prospect-list` · [docs](<https://snov.io/api#ViewProspectsInList>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `listId` | form | `integer` | yes |  |
| `page` | form | `integer` | no | The page to begin on. |
| `perPage` | form | `integer` | no | Prospects per page, at most 5,000. |

Returns `{ prospects: { id: string; name?: string; firstName?: string; lastName?: string; emails?: { email?: string }[] }[] }`.

### `api.prospects.get(…)`

`POST /v1/get-prospect-by-id` · [docs](<https://snov.io/api#FindProspectbyID>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | form | `string` | yes |

Returns `{ data: { id: string; name?: string; firstName?: string; lastName?: string; industry?: string; country?: string; locality?: string } }`.

### `api.prospects.create(…)`

`POST /v1/add-prospect-to-list` · [docs](<https://snov.io/api#AddProspectToList>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `listId` | body | `integer` | yes |  |
| `email` | body | `string` | no |  |
| `fullName` | body | `string` | no |  |
| `firstName` | body | `string` | no |  |
| `lastName` | body | `string` | no |  |
| `position` | body | `string` | no |  |
| `companyName` | body | `string` | no |  |
| `companySite` | body | `string` | no | The company's website, as http://example.com. |
| `socialLinks` | body | `{ linkedIn?: string }` | no | The prospect's LinkedIn profile link. |
| `updateContact` | body | `false` | yes | Always false: a create never changes an existing prospect. |

Require at least one set: `email`; or `socialLinks.linkedIn`.

Returns `{ success?: boolean; id?: string; added?: boolean; updated?: boolean }`.

### `api.people.get(…)`

`POST /v1/get-profile-by-email` · [docs](<https://snov.io/api#GetProfileByEmail>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `email` | form | `string` | yes |

Returns `{ id: integer; name?: string; firstName?: string; lastName?: string; industry?: string; country?: string; locality?: string; source?: string }`.
