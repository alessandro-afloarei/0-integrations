# Streak

Generated from [`src/catalogue/streak.ts`](../../src/catalogue/streak.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `streak`, imported from `0-integrations/catalogue/streak`
- Categories: crm
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://streak.readme.io/docs/authentication
- Base URL: `https://api.streak.com/api`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Streak account. In Gmail, open the Streak sidebar's Integrations, then under Streak API: Create New Key. A key has all of the same privileges you have in Streak: every pipeline you can open, with the email threads and files in its boxes, and it can also change and delete boxes, pipelines, contacts and organizations, and share a pipeline with other people, who are emailed. |

```ts
import { streak } from '0-integrations/catalogue/streak';

// In integrations({ ... }):
entries: [streak],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/streak.
const api = await app.open(streak, connectionId, owner);
const answer = await api?.contacts.search({ query: … });
```

## Operations

A key ending in `?` may be missing or null.

### `contacts.search`

`GET /v1/search` · [docs](https://streak.readme.io/reference/searching-for-boxes-contacts-and-organizations)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | a string | yes | The search term, such as an email address; boxes and organizations match too. |

Returns an object with `results` (an object with `contacts?` (a list, each an object with `key` (a string), `teamKey?` (a string), `givenName?` (a string), `familyName?` (a string), `emailAddresses?` (a list, each a string), `title?` (a string), `creationDate?` (an integer), `lastSavedTimestamp?` (an integer))).

### `contacts.get`

`GET /v2/contacts/{contactKey}` · [docs](https://streak.readme.io/reference/read-a-contact-1)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contactKey` | path | a string | yes |  |

Returns an object with `key` (a string), `teamKey?` (a string), `givenName?` (a string), `familyName?` (a string), `emailAddresses?` (a list, each a string), `title?` (a string), `creationDate?` (an integer), `lastSavedTimestamp?` (an integer).

### `contacts.create`

`POST /v2/teams/{teamKey}/contacts/` · [docs](https://streak.readme.io/reference/create-a-contact)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `teamKey` | path | a string | yes |  |
| `givenName` | body | a string | no |  |
| `familyName` | body | a string | no |  |
| `title` | body | a string | no |  |
| `emailAddresses` | body | a list, each a string | yes | No address twice. |

Returns an object with `key` (a string), `teamKey?` (a string), `givenName?` (a string), `familyName?` (a string), `emailAddresses?` (a list, each a string), `title?` (a string), `creationDate?` (an integer), `lastSavedTimestamp?` (an integer).

### `contacts.update`

`POST /v2/contacts/{contactKey}` · [docs](https://streak.readme.io/reference/update-a-contact-1)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contactKey` | path | a string | yes |  |
| `givenName` | body | a string | no |  |
| `familyName` | body | a string | no |  |
| `title` | body | a string | no |  |
| `emailAddresses` | body | a list, each a string | no | The contact's only email addresses: send every address it keeps, not only a new one. |

Returns an object with `key` (a string), `teamKey?` (a string), `givenName?` (a string), `familyName?` (a string), `emailAddresses?` (a list, each a string), `title?` (a string), `creationDate?` (an integer), `lastSavedTimestamp?` (an integer).

### `boxes.list`

`GET /v1/pipelines/{pipelineKey}/boxes` · [docs](https://streak.readme.io/reference/list-all-boxes-in-pipeline)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pipelineKey` | path | a string | yes |  |

Returns a list, each an object with `boxKey` (a string), `name?` (a string), `pipelineKey?` (a string), `stageKey?` (a string), `creationTimestamp?` (an integer), `lastUpdatedTimestamp?` (an integer).

### `pipelines.list`

`GET /v1/pipelines` · [docs](https://streak.readme.io/reference/list-all-pipelines)

Returns a list, each an object with `pipelineKey` (a string), `name?` (a string), `creationTimestamp?` (an integer), `lastUpdatedTimestamp?` (an integer).

### `teams.list`

`GET /v2/users/me/teams` · [docs](https://streak.readme.io/reference/get-teams)

Returns an object with `results` (a list, each an object with `key` (a string), `name?` (a string), `creationDate?` (an integer)).

## Webhook

The `x-streak-webhook-token` header is the secret itself.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/streak` once `webhooks: { secrets: { streak: secret } }` holds the secret.
