# Snov.io

Generated from [`src/catalogue/snovio.ts`](../../src/catalogue/snovio.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://snov.io/api#Authentification>
- Id: `snovio`, imported from `0-integrations/catalogue/snovio`
- Categories: sales
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.snov.io`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### Token

What the person enters is posted to `https://api.snov.io/v1/oauth/access_token` for a short-lived token, sent on every call as a Bearer token in `authorization` and asked for again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `clientId` | Client ID | the person |  |  | Your id, in your account settings under API. |
| `clientSecret` | Client secret | the person, secret |  |  | Your secret key, in your account settings under API. The API is on paid plans; a free plan asks Snov.io for test access. The pair has no scopes: it can also spend the account's credits, create, start, pause and delete campaigns, set a recipient's status in a campaign, connect, warm up and delete sender accounts, and add to and change prospect lists and do-not-email lists. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.campaigns.list(…)`

`GET /v1/get-user-campaigns` · [docs](<https://snov.io/api#UserCampaigns>)

Returns a list, each an object with `id` (an integer), `campaign?` (a string), `list_id?` (an integer), `status?` (a string), `created_at?` (an integer), `updated_at?` (an integer), `started_at?` (an integer).

### `api.lists.list(…)`

`GET /v1/get-user-lists` · [docs](<https://snov.io/api#UserLists>)

Returns a list, each an object with `id` (an integer), `name?` (a string), `contacts?` (an integer), `isDeleted?` (a boolean).

### `api.prospects.list(…)`

`POST /v1/prospect-list` · [docs](<https://snov.io/api#ViewProspectsInList>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `listId` | form | an integer | yes |  |
| `page` | form | an integer | no | The page to begin on. |
| `perPage` | form | an integer | no | Prospects per page, at most 5,000. |

Returns an object with `prospects` (a list, each an object with `id` (a string), `name?` (a string), `firstName?` (a string), `lastName?` (a string), `emails?` (a list, each an object with `email?` (a string))).

### `api.prospects.get(…)`

`POST /v1/get-prospect-by-id` · [docs](<https://snov.io/api#FindProspectbyID>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | form | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `name?` (a string), `firstName?` (a string), `lastName?` (a string), `industry?` (a string), `country?` (a string), `locality?` (a string)).

### `api.prospects.create(…)`

`POST /v1/add-prospect-to-list` · [docs](<https://snov.io/api#AddProspectToList>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `listId` | body | an integer | yes |  |
| `email` | body | a string | no |  |
| `fullName` | body | a string | no |  |
| `firstName` | body | a string | no |  |
| `lastName` | body | a string | no |  |
| `position` | body | a string | no |  |
| `companyName` | body | a string | no |  |
| `companySite` | body | a string | no | The company's website, as http://example.com. |
| `socialLinks` | body | an object with `linkedIn?` (a string) | no | The prospect's LinkedIn profile link. |
| `updateContact` | body | `false` | yes | Always false: a create never changes an existing prospect. |

Give every argument of at least one set: `email`; or `socialLinks.linkedIn`.

Returns an object with `success?` (a boolean), `id?` (a string), `added?` (a boolean), `updated?` (a boolean).

### `api.people.get(…)`

`POST /v1/get-profile-by-email` · [docs](<https://snov.io/api#GetProfileByEmail>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | form | a string | yes |  |

Returns an object with `id` (an integer), `name?` (a string), `firstName?` (a string), `lastName?` (a string), `industry?` (a string), `country?` (a string), `locality?` (a string), `source?` (a string).
