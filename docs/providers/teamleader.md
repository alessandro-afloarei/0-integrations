# Teamleader Focus

Generated from [`src/catalogue/teamleader.ts`](../../src/catalogue/teamleader.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.focus.teamleader.eu/docs/authentication>
- Import: `import { teamleader } from '0-integrations/catalogue/teamleader'`
- Categories: crm
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.focus.teamleader.eu`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.teamleader` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://focus.teamleader.eu/oauth2/authorize`; the code is exchanged at `https://focus.teamleader.eu/oauth2/access_token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/teamleader`.
- Scopes: none.
- Refresh: `https://focus.teamleader.eu/oauth2/access_token`.
- Revoke: none declared.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.contacts.list(…)`

`POST /contacts.list` · [docs](<https://developer.focus.teamleader.eu/docs/api/contacts-list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | body | `{ email?: { type: string; email: string }; company_id?: string; term?: string; updated_since?: string }` | no | email: { type: "primary", email }; term searches names, email and telephone. |
| `page` | body | `{ size?: number }` | no | size: 20 by default. |

Yields `{ id: string; first_name?: string; last_name?: string; status?: string; emails?: { type?: string; email?: string }[]; web_url?: string; added_at?: string; updated_at?: string }`.

Paged (`page`), read with `for await`.

### `api.contacts.get(…)`

`POST /contacts.info` · [docs](<https://developer.focus.teamleader.eu/docs/api/contacts-info>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | body | `string` | yes |

Returns `{ data: { id: string; first_name?: string; last_name?: string; status?: string; emails?: { type?: string; email?: string }[]; web_url?: string; added_at?: string; updated_at?: string } }`.

### `api.contacts.create(…)`

`POST /contacts.add` · [docs](<https://developer.focus.teamleader.eu/docs/api/contacts-add>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `last_name` | body | `string` | yes |  |
| `first_name` | body | `string` | no |  |
| `emails` | body | `{ type: string; email: string }[]` | no | Each type is primary. |

Returns `{ data: { id: string; type?: string } }`.

### `api.contacts.update(…)`

`POST /contacts.update` · [docs](<https://developer.focus.teamleader.eu/docs/api/contacts-update>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | body | `string` | yes |  |
| `first_name` | body | `string` | no |  |
| `last_name` | body | `string` | no |  |
| `emails` | body | `{ type: string; email: string }[]` | no | Each type is primary. |

Returns provider response as-is (or `null` when empty).

### `api.companies.list(…)`

`POST /companies.list` · [docs](<https://developer.focus.teamleader.eu/docs/api/companies-list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | body | `{ term?: string; updated_since?: string }` | no |  |
| `page` | body | `{ size?: number }` | no | size: 20 by default. |

Yields `{ id: string; name?: string; status?: string; website?: string; web_url?: string; added_at?: string; updated_at?: string }`.

Paged (`page`), read with `for await`.

### `api.deals.list(…)`

`POST /deals.list` · [docs](<https://developer.focus.teamleader.eu/docs/api/deals-list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page` | body | `{ size?: number }` | no | size: 20 by default. |

Yields `{ id: string; title?: string; status?: string; lead?: { customer?: { type?: string; id?: string } }; estimated_value?: { amount?: number; currency?: string }; web_url?: string; created_at?: string; updated_at?: string }`.

Paged (`page`), read with `for await`.
