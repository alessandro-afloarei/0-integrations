# Nutshell

Generated from [`src/catalogue/nutshell.ts`](../../src/catalogue/nutshell.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `nutshell`, imported from `0-integrations/catalogue/nutshell`
- Categories: crm
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.nutshell.com/docs/api-authentication
- Base URL: `https://app.nutshell.com/rest`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `email` | Nutshell email | the person |  |  | The email address you sign in to Nutshell with. |
| `apiKey` | API key | the person, secret |  |  | Create it under Setup, then API keys, and choose the API access permission type: a web-only key (for HTML forms) cannot sign in. |

```ts
import { nutshell } from '0-integrations/catalogue/nutshell';

// In integrations({ ... }):
entries: [nutshell],

// The person's form posts { secret: { apiKey }, values: { email } } to https://app.example.com/api/integrations/connect/nutshell.
const api = await app.open(nutshell, connectionId, owner);
const answer = await api?.contacts.list();
```

## Operations

A key ending in `?` may be missing or null.

### `contacts.list`

`GET /contacts` · [docs](https://developers.nutshell.com/reference/cde301caba6b033521a71e6bed772a58)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no | Only the contacts with this email address. |
| `page[limit]` | query | an integer | no | Results a page. |

Returns an object with `contacts` (a list, each an object with `id` (a string), `name?` (a string), `firstName?` (a string), `lastName?` (a string), `emails?` (a list, each an object with `value?` (a string), `isPrimary?` (a boolean)), `htmlUrl?` (a string), `createdTime?` (an integer)).

Paged (`page`): a walk reads the records at `contacts`.

### `contacts.get`

`GET /contacts/{id}` · [docs](https://developers.nutshell.com/reference/8a291bf9a1a7e4a7fd1ca0cabfdaa8a7)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes | An API ID such as 3-contacts. |

Returns an object with `contacts` (a list, each an object with `id` (a string), `name?` (a string), `firstName?` (a string), `lastName?` (a string), `emails?` (a list, each an object with `value?` (a string), `isPrimary?` (a boolean)), `htmlUrl?` (a string), `createdTime?` (an integer)).

### `contacts.create`

`POST /contacts` · [docs](https://developers.nutshell.com/reference/376a09558c05d3d4d273459f15a57326)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contacts` | body | a list, each an object with `name?` (a string), `description?` (a string), `emails?` (a list, each an object with `value?` (a string), `isPrimary?` (a boolean)), `links?` (an object with `accounts?` (a list, each a string), `owner?` (a string)) | no | One contact: only one is created at a time. |

Returns an object with `contacts` (a list, each an object with `id` (a string), `name?` (a string), `firstName?` (a string), `lastName?` (a string), `emails?` (a list, each an object with `value?` (a string), `isPrimary?` (a boolean)), `htmlUrl?` (a string), `createdTime?` (an integer)).

### `accounts.list`

`GET /accounts` · [docs](https://developers.nutshell.com/reference/ee7a9535ab7ae30da91d6d9cebe2ed85)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[limit]` | query | a string | no | Results a page. |

Returns an object with `accounts` (a list, each an object with `id` (a string), `name?` (a string), `description?` (a string), `htmlUrl?` (a string), `createdTime?` (an integer)).

Paged (`page`): a walk reads the records at `accounts`.

### `leads.list`

`GET /leads` · [docs](https://developers.nutshell.com/reference/132e65861bebcb3781c3d37e66aff309)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[limit]` | query | an integer | no | Results a page. |

Returns an object with `leads` (a list, each an object with `id` (a string), `name?` (a string), `status?` (a string), `htmlUrl?` (a string), `createdTime?` (an object with `timestamp?` (a number))).

Paged (`page`): a walk reads the records at `leads`.
