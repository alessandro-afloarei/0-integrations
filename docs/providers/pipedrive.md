# Pipedrive

Generated from [`src/catalogue/pipedrive.ts`](../../src/catalogue/pipedrive.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `pipedrive`, imported from `0-integrations/catalogue/pipedrive`
- Categories: crm
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://pipedrive.readme.io/docs/marketplace-oauth-authorization
- Base URL: `https://{apiDomain}/api`

## Sign-in

### OAuth 2

The person consents at `https://oauth.pipedrive.com/oauth/authorize`; the code is exchanged at `https://oauth.pipedrive.com/oauth/token`.

- Scopes asked: —.
- Refresh: a grant with a refresh token is refreshed at `https://oauth.pipedrive.com/oauth/token`.
- Revoke: RFC 7009 at `https://oauth.pipedrive.com/oauth/revoke`, the refresh token.

```ts
import { pipedrive } from '0-integrations/catalogue/pipedrive';

// In integrations({ ... }):
entries: [pipedrive],
oauth: { pipedrive: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/pipedrive; the person starts with a form posted to https://app.example.com/api/integrations/connect/pipedrive.
const api = await app.open(pipedrive, connectionId, owner);
const answer = await api?.persons.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `companyDomain` | Company domain | the person |  |  | The acme of acme.pipedrive.com. |
| `apiToken` | API token | the person, secret |  |  | For your own company: Personal preferences, API. It acts as you, with access to all your data. |

```ts
import { pipedrive } from '0-integrations/catalogue/pipedrive';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(pipedrive, 'key')],

// The person's form posts { secret: { apiToken }, values: { companyDomain } } to https://app.example.com/api/integrations/connect/pipedrive.
const api = await app.open(pipedrive, connectionId, owner);
const answer = await api?.persons.list();
```

## Operations

A key ending in `?` may be missing or null.

### `persons.list`

`GET /v2/persons` · [docs](https://developers.pipedrive.com/docs/api/v1/Persons#getPersons)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `org_id` | query | an integer | no |  |
| `limit` | query | an integer | no | 100 by default, at most 500. |

Returns an object with `data` (a list, each an object with `id` (an integer), `name?` (a string), `emails?` (a list, each an object with `value?` (a string), `primary?` (a boolean)), `org_id?` (an integer), `owner_id?` (an integer), `add_time?` (a string), `update_time?` (a string), `custom_fields?` (any JSON value)).

Paged (`cursor`): a walk reads the records at `data`.

### `persons.search`

`GET /v2/persons/search` · [docs](https://developers.pipedrive.com/docs/api/v1/Persons#searchPersons)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `term` | query | a string | yes | At least 2 characters (or 1 with exact_match). |
| `fields` | query | a string | no | Comma-separated fields to search, such as email; all of them by default. |
| `exact_match` | query | a boolean | no |  |
| `organization_id` | query | an integer | no |  |
| `limit` | query | an integer | no | 100 by default, at most 100. |

Returns an object with `data` (an object with `items` (a list, each an object with `result_score?` (a number), `item` (an object with `id` (an integer), `name?` (a string), `emails?` (a list, each a string), `organization?` (an object with `id?` (an integer), `name?` (a string)), `owner?` (an object with `id?` (an integer))))).

Paged (`cursor`): a walk reads the records at `data.items`.

### `persons.get`

`GET /v2/persons/{id}` · [docs](https://developers.pipedrive.com/docs/api/v1/Persons#getPerson)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `data` (an object with `id` (an integer), `name?` (a string), `emails?` (a list, each an object with `value?` (a string), `primary?` (a boolean)), `org_id?` (an integer), `owner_id?` (an integer), `add_time?` (a string), `update_time?` (a string), `custom_fields?` (any JSON value)), or null when it is not found.

### `persons.create`

`POST /v2/persons` · [docs](https://developers.pipedrive.com/docs/api/v1/Persons#addPerson)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | a string | yes |  |
| `emails` | body | a list, each an object with `value?` (a string), `primary?` (a boolean), `label?` (a string) | no |  |
| `org_id` | body | an integer | no |  |
| `owner_id` | body | an integer | no |  |

Returns an object with `data` (an object with `id` (an integer), `name?` (a string), `emails?` (a list, each an object with `value?` (a string), `primary?` (a boolean)), `org_id?` (an integer), `owner_id?` (an integer), `add_time?` (a string), `update_time?` (a string), `custom_fields?` (any JSON value)).

### `persons.update`

`PATCH /v2/persons/{id}` · [docs](https://developers.pipedrive.com/docs/api/v1/Persons#updatePerson)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |
| `name` | body | a string | no |  |
| `emails` | body | a list, each an object with `value?` (a string), `primary?` (a boolean), `label?` (a string) | no |  |
| `org_id` | body | an integer | no |  |
| `owner_id` | body | an integer | no |  |

Returns an object with `data` (an object with `id` (an integer), `name?` (a string), `emails?` (a list, each an object with `value?` (a string), `primary?` (a boolean)), `org_id?` (an integer), `owner_id?` (an integer), `add_time?` (a string), `update_time?` (a string), `custom_fields?` (any JSON value)).

### `organizations.list`

`GET /v2/organizations` · [docs](https://developers.pipedrive.com/docs/api/v1/Organizations#getOrganizations)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 100 by default, at most 500. |

Returns an object with `data` (a list, each an object with `id` (an integer), `name?` (a string), `owner_id?` (an integer), `website?` (a string), `add_time?` (a string), `update_time?` (a string), `custom_fields?` (any JSON value)).

Paged (`cursor`): a walk reads the records at `data`.

### `deals.list`

`GET /v2/deals` · [docs](https://developers.pipedrive.com/docs/api/v1/Deals#getDeals)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `org_id` | query | an integer | no |  |
| `limit` | query | an integer | no | 100 by default, at most 500. |

Returns an object with `data` (a list, each an object with `id` (an integer), `title?` (a string), `status?` (a string), `person_id?` (an integer), `org_id?` (an integer), `add_time?` (a string), `update_time?` (a string), `custom_fields?` (any JSON value)).

Paged (`cursor`): a walk reads the records at `data`.

## Webhook

HTTP Basic: `authorization` holds the secret, `user:password`.
Each delivery is deduped on `meta.version`, `meta.id`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/pipedrive` once `webhooks: { secrets: { pipedrive: secret } }` holds the secret.
