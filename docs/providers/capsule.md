# Capsule

Generated from [`src/catalogue/capsule.ts`](../../src/catalogue/capsule.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.capsulecrm.com/v2/overview/authentication>
- Import: `import { capsule } from '0-integrations/catalogue/capsule'`
- Categories: crm
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.capsulecrm.com/api/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.capsule` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://api.capsulecrm.com/oauth/authorise`; the code is exchanged at `https://api.capsulecrm.com/oauth/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/capsule`.
- Scopes: `read`, `write`.
- Refresh: `https://api.capsulecrm.com/oauth/token`.
- Revoke: RFC 7009 at `https://api.capsulecrm.com/oauth/token/revoke`, sending refresh token, else access token.

### Key

Use `signInWith(capsule, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiToken` | API authentication token | the user, secret | For your own Capsule account: under My Preferences, then API Authentication Tokens. An app for other people connects with the OAuth 2 sign-in. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.parties.list(…)`

`GET /parties` · [docs](<https://developer.capsulecrm.com/v2/operations/Party#listParties>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `perPage` | query | `integer` | no | Results per page: 50 by default, 1 to 100. |

Yields `{ id: integer; type?: string; firstName?: string; lastName?: string; name?: string; emailAddresses?: { address?: string; type?: string }[]; organisation?: { id?: integer; name?: string }; updatedAt?: string }`.

Paged (`linkHeader`), read with `for await`.

### `api.parties.get(…)`

`GET /parties/{partyId}` · [docs](<https://developer.capsulecrm.com/v2/operations/Party#showParty>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `partyId` | path | `integer` | yes |

Returns `{ party: { id: integer; type?: string; firstName?: string; lastName?: string; name?: string; emailAddresses?: { address?: string; type?: string }[]; organisation?: { id?: integer; name?: string }; updatedAt?: string } }`.

### `api.parties.create(…)`

`POST /parties` · [docs](<https://developer.capsulecrm.com/v2/operations/Party#createParty>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `party` | body | `{ type: string; firstName?: string; lastName?: string; name?: string; jobTitle?: string; emailAddresses?: { address: string; type?: string }[]; organisation?: { id?: integer; name?: string } }` | yes | type is person (firstName, lastName) or organisation (name, which it requires: "trying to create an organisation without a name" answers 422). |

Returns `{ party: { id: integer; type?: string; firstName?: string; lastName?: string; name?: string; emailAddresses?: { address?: string; type?: string }[]; organisation?: { id?: integer; name?: string }; updatedAt?: string } }`.

### `api.parties.update(…)`

`PUT /parties/{partyId}` · [docs](<https://developer.capsulecrm.com/v2/operations/Party#updateParty>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `partyId` | path | `integer` | yes |  |
| `party` | body | `{ firstName?: string; lastName?: string; name?: string; jobTitle?: string; emailAddresses?: { address: string; type?: string }[]; organisation?: { id?: integer; name?: string } }` | yes | Only the fields sent change; an email address without an id is added. |

Returns `{ party: { id: integer; type?: string; firstName?: string; lastName?: string; name?: string; emailAddresses?: { address?: string; type?: string }[]; organisation?: { id?: integer; name?: string }; updatedAt?: string } }`.

### `api.parties.search(…)`

`GET /parties/search` · [docs](<https://developer.capsulecrm.com/v2/operations/Party#searchParties>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `q` | query | `string` | no | The value to search for, such as a name, a postcode or a phone number. |
| `perPage` | query | `integer` | no | Results per page: 50 by default, 1 to 100. |

Yields `{ id: integer; type?: string; firstName?: string; lastName?: string; name?: string; emailAddresses?: { address?: string; type?: string }[]; organisation?: { id?: integer; name?: string }; updatedAt?: string }`.

Paged (`linkHeader`), read with `for await`.

### `api.opportunities.list(…)`

`GET /opportunities` · [docs](<https://developer.capsulecrm.com/v2/operations/Opportunity#listOpportunities>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `perPage` | query | `integer` | no | Results per page: 50 by default, 1 to 100. |

Yields `{ id: integer; name?: string; party?: { id?: integer; name?: string }; milestone?: { id?: integer; name?: string }; value?: { amount?: number; currency?: string }; closedOn?: string; createdAt?: string; updatedAt?: string }`.

Paged (`linkHeader`), read with `for await`.
