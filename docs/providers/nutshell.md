# Nutshell

Generated from [`src/catalogue/nutshell.ts`](../../src/catalogue/nutshell.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.nutshell.com/docs/api-authentication>
- Import: `import { nutshell } from '0-integrations/catalogue/nutshell'`
- Categories: crm
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://app.nutshell.com/rest`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{email}` and password `{apiKey}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `email` | Nutshell email | the user | The email address you sign in to Nutshell with. |
| `apiKey` | API key | the user, secret | Create it under Setup, then API keys, and choose the API access permission type: a web-only key (for HTML forms) cannot sign in. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://developers.nutshell.com/reference/cde301caba6b033521a71e6bed772a58>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | `string` | no | Only the contacts with this email address. |
| `page[limit]` | query | `integer` | no | Results a page. |

Yields `{ id: string; name?: string; firstName?: string; lastName?: string; emails?: { value?: string; isPrimary?: boolean }[]; htmlUrl?: string; createdTime?: integer }`.

Paged (`page`), read with `for await`.

### `api.contacts.get(…)`

`GET /contacts/{id}` · [docs](<https://developers.nutshell.com/reference/8a291bf9a1a7e4a7fd1ca0cabfdaa8a7>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes | An API ID such as 3-contacts. |

Returns `{ contacts: { id: string; name?: string; firstName?: string; lastName?: string; emails?: { value?: string; isPrimary?: boolean }[]; htmlUrl?: string; createdTime?: integer }[] }`.

### `api.contacts.create(…)`

`POST /contacts` · [docs](<https://developers.nutshell.com/reference/376a09558c05d3d4d273459f15a57326>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contacts` | body | `{ name?: string; description?: string; emails?: { value?: string; isPrimary?: boolean }[]; links?: { accounts?: string[]; owner?: string } }[]` | no | One contact: only one is created at a time. |

Returns `{ contacts: { id: string; name?: string; firstName?: string; lastName?: string; emails?: { value?: string; isPrimary?: boolean }[]; htmlUrl?: string; createdTime?: integer }[] }`.

### `api.accounts.list(…)`

`GET /accounts` · [docs](<https://developers.nutshell.com/reference/ee7a9535ab7ae30da91d6d9cebe2ed85>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[limit]` | query | `string` | no | Results a page. |

Yields `{ id: string; name?: string; description?: string; htmlUrl?: string; createdTime?: integer }`.

Paged (`page`), read with `for await`.

### `api.leads.list(…)`

`GET /leads` · [docs](<https://developers.nutshell.com/reference/132e65861bebcb3781c3d37e66aff309>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[limit]` | query | `integer` | no | Results a page. |

Yields `{ id: string; name?: string; status?: string; htmlUrl?: string; createdTime?: { timestamp?: number } }`.

Paged (`page`), read with `for await`.
