# Capsule

Generated from [`src/catalogue/capsule.ts`](../../src/catalogue/capsule.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `capsule`, imported from `0-integrations/catalogue/capsule`
- Categories: crm
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.capsulecrm.com/v2/overview/authentication
- Base URL: `https://api.capsulecrm.com/api/v2`

## Sign-in

### OAuth 2

The person consents at `https://api.capsulecrm.com/oauth/authorise`; the code is exchanged at `https://api.capsulecrm.com/oauth/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API authentication token | the person, secret |  |  | For your own Capsule account: under My Preferences, then API Authentication Tokens. An app for other people connects with the OAuth 2 sign-in. |

- Scopes asked: `read`, `write`.
- Refresh: a grant with a refresh token is refreshed at `https://api.capsulecrm.com/oauth/token`.
- Revoke: RFC 7009 at `https://api.capsulecrm.com/oauth/token/revoke`, the refresh and access token.

```ts
import { capsule } from '0-integrations/catalogue/capsule';

// In integrations({ ... }):
entries: [capsule],
oauth: { capsule: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/capsule; the person starts with a form posted to https://app.example.com/api/integrations/connect/capsule.
const api = await app.open(capsule, connectionId, owner);
const answer = await api?.parties.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API authentication token | the person, secret |  |  | For your own Capsule account: under My Preferences, then API Authentication Tokens. An app for other people connects with the OAuth 2 sign-in. |

```ts
import { capsule } from '0-integrations/catalogue/capsule';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(capsule, 'key')],

// The person's form posts { secret: { apiToken } } to https://app.example.com/api/integrations/connect/capsule.
const api = await app.open(capsule, connectionId, owner);
const answer = await api?.parties.list();
```

## Operations

A key ending in `?` may be missing or null.

### `parties.list`

`GET /parties` · [docs](https://developer.capsulecrm.com/v2/operations/Party#listParties)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `perPage` | query | an integer | no | Results per page: 50 by default, 1 to 100. |

Returns an object with `parties` (a list, each an object with `id` (an integer), `type?` (a string), `firstName?` (a string), `lastName?` (a string), `name?` (a string), `emailAddresses?` (a list, each an object with `address?` (a string), `type?` (a string)), `organisation?` (an object with `id?` (an integer), `name?` (a string)), `updatedAt?` (a string)).

Paged (`linkHeader`): a walk reads the records at `parties`.

### `parties.get`

`GET /parties/{partyId}` · [docs](https://developer.capsulecrm.com/v2/operations/Party#showParty)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `partyId` | path | an integer | yes |  |

Returns an object with `party` (an object with `id` (an integer), `type?` (a string), `firstName?` (a string), `lastName?` (a string), `name?` (a string), `emailAddresses?` (a list, each an object with `address?` (a string), `type?` (a string)), `organisation?` (an object with `id?` (an integer), `name?` (a string)), `updatedAt?` (a string)).

### `parties.create`

`POST /parties` · [docs](https://developer.capsulecrm.com/v2/operations/Party#createParty)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `party` | body | an object with `type` (a string), `firstName?` (a string), `lastName?` (a string), `name?` (a string), `jobTitle?` (a string), `emailAddresses?` (a list, each an object with `address` (a string), `type?` (a string)), `organisation?` (an object with `id?` (an integer), `name?` (a string)) | yes | type is person (firstName, lastName) or organisation (name, which it requires: "trying to create an organisation without a name" answers 422). |

Returns an object with `party` (an object with `id` (an integer), `type?` (a string), `firstName?` (a string), `lastName?` (a string), `name?` (a string), `emailAddresses?` (a list, each an object with `address?` (a string), `type?` (a string)), `organisation?` (an object with `id?` (an integer), `name?` (a string)), `updatedAt?` (a string)).

### `parties.update`

`PUT /parties/{partyId}` · [docs](https://developer.capsulecrm.com/v2/operations/Party#updateParty)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `partyId` | path | an integer | yes |  |
| `party` | body | an object with `firstName?` (a string), `lastName?` (a string), `name?` (a string), `jobTitle?` (a string), `emailAddresses?` (a list, each an object with `address` (a string), `type?` (a string)), `organisation?` (an object with `id?` (an integer), `name?` (a string)) | yes | Only the fields sent change; an email address without an id is added. |

Returns an object with `party` (an object with `id` (an integer), `type?` (a string), `firstName?` (a string), `lastName?` (a string), `name?` (a string), `emailAddresses?` (a list, each an object with `address?` (a string), `type?` (a string)), `organisation?` (an object with `id?` (an integer), `name?` (a string)), `updatedAt?` (a string)).

### `parties.search`

`GET /parties/search` · [docs](https://developer.capsulecrm.com/v2/operations/Party#searchParties)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `q` | query | a string | no | The value to search for, such as a name, a postcode or a phone number. |
| `perPage` | query | an integer | no | Results per page: 50 by default, 1 to 100. |

Returns an object with `parties` (a list, each an object with `id` (an integer), `type?` (a string), `firstName?` (a string), `lastName?` (a string), `name?` (a string), `emailAddresses?` (a list, each an object with `address?` (a string), `type?` (a string)), `organisation?` (an object with `id?` (an integer), `name?` (a string)), `updatedAt?` (a string)).

Paged (`linkHeader`): a walk reads the records at `parties`.

### `opportunities.list`

`GET /opportunities` · [docs](https://developer.capsulecrm.com/v2/operations/Opportunity#listOpportunities)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `perPage` | query | an integer | no | Results per page: 50 by default, 1 to 100. |

Returns an object with `opportunities` (a list, each an object with `id` (an integer), `name?` (a string), `party?` (an object with `id?` (an integer), `name?` (a string)), `milestone?` (an object with `id?` (an integer), `name?` (a string)), `value?` (an object with `amount?` (a number), `currency?` (a string)), `closedOn?` (a string), `createdAt?` (a string), `updatedAt?` (a string)).

Paged (`linkHeader`): a walk reads the records at `opportunities`.
