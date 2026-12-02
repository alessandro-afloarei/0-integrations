# Capsule

Generated from [`src/catalogue/capsule.ts`](../../src/catalogue/capsule.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.capsulecrm.com/v2/overview/authentication>
- Id: `capsule`, imported from `0-integrations/catalogue/capsule`
- Categories: crm
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.capsulecrm.com/api/v2`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.capsule` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://api.capsulecrm.com/oauth/authorise`; the code is exchanged at `https://api.capsulecrm.com/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/capsule`.
- Scopes asked: `read`, `write`.
- Refresh: a grant with a refresh token is refreshed at `https://api.capsulecrm.com/oauth/token`.
- Revoke: RFC 7009 at `https://api.capsulecrm.com/oauth/token/revoke`, sending the refresh token, else the access token.

### Key

Offered in place of the first sign-in by `signInWith(capsule, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API authentication token | the person, secret |  |  | For your own Capsule account: under My Preferences, then API Authentication Tokens. An app for other people connects with the OAuth 2 sign-in. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.parties.list(…)`

`GET /parties` · [docs](<https://developer.capsulecrm.com/v2/operations/Party#listParties>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `perPage` | query | an integer | no | Results per page: 50 by default, 1 to 100. |

Yields each record: an object with `id` (an integer), `type?` (a string), `firstName?` (a string), `lastName?` (a string), `name?` (a string), `emailAddresses?` (a list, each an object with `address?` (a string), `type?` (a string)), `organisation?` (an object with `id?` (an integer), `name?` (a string)), `updatedAt?` (a string).

Paged (`linkHeader`), read with `for await`.

### `api.parties.get(…)`

`GET /parties/{partyId}` · [docs](<https://developer.capsulecrm.com/v2/operations/Party#showParty>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `partyId` | path | an integer | yes |  |

Returns an object with `party` (an object with `id` (an integer), `type?` (a string), `firstName?` (a string), `lastName?` (a string), `name?` (a string), `emailAddresses?` (a list, each an object with `address?` (a string), `type?` (a string)), `organisation?` (an object with `id?` (an integer), `name?` (a string)), `updatedAt?` (a string)).

### `api.parties.create(…)`

`POST /parties` · [docs](<https://developer.capsulecrm.com/v2/operations/Party#createParty>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `party` | body | an object with `type` (a string), `firstName?` (a string), `lastName?` (a string), `name?` (a string), `jobTitle?` (a string), `emailAddresses?` (a list, each an object with `address` (a string), `type?` (a string)), `organisation?` (an object with `id?` (an integer), `name?` (a string)) | yes | type is person (firstName, lastName) or organisation (name, which it requires: "trying to create an organisation without a name" answers 422). |

Returns an object with `party` (an object with `id` (an integer), `type?` (a string), `firstName?` (a string), `lastName?` (a string), `name?` (a string), `emailAddresses?` (a list, each an object with `address?` (a string), `type?` (a string)), `organisation?` (an object with `id?` (an integer), `name?` (a string)), `updatedAt?` (a string)).

### `api.parties.update(…)`

`PUT /parties/{partyId}` · [docs](<https://developer.capsulecrm.com/v2/operations/Party#updateParty>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `partyId` | path | an integer | yes |  |
| `party` | body | an object with `firstName?` (a string), `lastName?` (a string), `name?` (a string), `jobTitle?` (a string), `emailAddresses?` (a list, each an object with `address` (a string), `type?` (a string)), `organisation?` (an object with `id?` (an integer), `name?` (a string)) | yes | Only the fields sent change; an email address without an id is added. |

Returns an object with `party` (an object with `id` (an integer), `type?` (a string), `firstName?` (a string), `lastName?` (a string), `name?` (a string), `emailAddresses?` (a list, each an object with `address?` (a string), `type?` (a string)), `organisation?` (an object with `id?` (an integer), `name?` (a string)), `updatedAt?` (a string)).

### `api.parties.search(…)`

`GET /parties/search` · [docs](<https://developer.capsulecrm.com/v2/operations/Party#searchParties>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `q` | query | a string | no | The value to search for, such as a name, a postcode or a phone number. |
| `perPage` | query | an integer | no | Results per page: 50 by default, 1 to 100. |

Yields each record: an object with `id` (an integer), `type?` (a string), `firstName?` (a string), `lastName?` (a string), `name?` (a string), `emailAddresses?` (a list, each an object with `address?` (a string), `type?` (a string)), `organisation?` (an object with `id?` (an integer), `name?` (a string)), `updatedAt?` (a string).

Paged (`linkHeader`), read with `for await`.

### `api.opportunities.list(…)`

`GET /opportunities` · [docs](<https://developer.capsulecrm.com/v2/operations/Opportunity#listOpportunities>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `perPage` | query | an integer | no | Results per page: 50 by default, 1 to 100. |

Yields each record: an object with `id` (an integer), `name?` (a string), `party?` (an object with `id?` (an integer), `name?` (a string)), `milestone?` (an object with `id?` (an integer), `name?` (a string)), `value?` (an object with `amount?` (a number), `currency?` (a string)), `closedOn?` (a string), `createdAt?` (a string), `updatedAt?` (a string).

Paged (`linkHeader`), read with `for await`.
