# Streak

Generated from [`src/catalogue/streak.ts`](../../src/catalogue/streak.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://streak.readme.io/docs/authentication>
- Import: `import { streak } from '0-integrations/catalogue/streak'`
- Categories: crm
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.streak.com/api`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{apiKey}` and an empty password; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | For your own Streak account. In Gmail, open the Streak sidebar's Integrations, then under Streak API: Create New Key. A key has all of the same privileges you have in Streak: every pipeline you can open, with the email threads and files in its boxes, and it can also change and delete boxes, pipelines, contacts and organizations, and share a pipeline with other people, who are emailed. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.contacts.search(…)`

`GET /v1/search` · [docs](<https://streak.readme.io/reference/searching-for-boxes-contacts-and-organizations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | `string` | yes | The search term, such as an email address; boxes and organizations match too. |

Returns `{ results: { contacts?: { key: string; teamKey?: string; givenName?: string; familyName?: string; emailAddresses?: string[]; title?: string; creationDate?: integer; lastSavedTimestamp?: integer }[] } }`.

### `api.contacts.get(…)`

`GET /v2/contacts/{contactKey}` · [docs](<https://streak.readme.io/reference/read-a-contact-1>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `contactKey` | path | `string` | yes |

Returns `{ key: string; teamKey?: string; givenName?: string; familyName?: string; emailAddresses?: string[]; title?: string; creationDate?: integer; lastSavedTimestamp?: integer }`.

### `api.contacts.create(…)`

`POST /v2/teams/{teamKey}/contacts/` · [docs](<https://streak.readme.io/reference/create-a-contact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `teamKey` | path | `string` | yes |  |
| `givenName` | body | `string` | no |  |
| `familyName` | body | `string` | no |  |
| `title` | body | `string` | no |  |
| `emailAddresses` | body | `string[]` | yes | No address twice. |

Returns `{ key: string; teamKey?: string; givenName?: string; familyName?: string; emailAddresses?: string[]; title?: string; creationDate?: integer; lastSavedTimestamp?: integer }`.

### `api.contacts.update(…)`

`POST /v2/contacts/{contactKey}` · [docs](<https://streak.readme.io/reference/update-a-contact-1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contactKey` | path | `string` | yes |  |
| `givenName` | body | `string` | no |  |
| `familyName` | body | `string` | no |  |
| `title` | body | `string` | no |  |
| `emailAddresses` | body | `string[]` | no | The contact's only email addresses: send every address it keeps, not only a new one. |

Returns `{ key: string; teamKey?: string; givenName?: string; familyName?: string; emailAddresses?: string[]; title?: string; creationDate?: integer; lastSavedTimestamp?: integer }`.

### `api.boxes.list(…)`

`GET /v1/pipelines/{pipelineKey}/boxes` · [docs](<https://streak.readme.io/reference/list-all-boxes-in-pipeline>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `pipelineKey` | path | `string` | yes |

Returns `{ boxKey: string; name?: string; pipelineKey?: string; stageKey?: string; creationTimestamp?: integer; lastUpdatedTimestamp?: integer }[]`.

### `api.pipelines.list(…)`

`GET /v1/pipelines` · [docs](<https://streak.readme.io/reference/list-all-pipelines>)

Returns `{ pipelineKey: string; name?: string; creationTimestamp?: integer; lastUpdatedTimestamp?: integer }[]`.

### `api.teams.list(…)`

`GET /v2/users/me/teams` · [docs](<https://streak.readme.io/reference/get-teams>)

Returns `{ results: { key: string; name?: string; creationDate?: integer }[] }`.

## Webhook

Header `x-streak-webhook-token` matches the shared secret.

Webhook endpoint: `<baseUrl>/webhooks/streak`.
