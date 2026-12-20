# Zoho CRM

Generated from [`src/catalogue/zohocrm.ts`](../../src/catalogue/zohocrm.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://www.zoho.com/crm/developer/docs/api/v8/multi-dc.html>
- Import: `import { zohocrm } from '0-integrations/catalogue/zohocrm'`
- Categories: crm
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiDomain}/crm/v8`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.zohocrm` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://accounts.zoho.com/oauth/v2/auth`; the code is exchanged at `https://{accountsHost}/oauth/v2/token`; the access token is sent in the `authorization` header as `Zoho-oauthtoken {token}`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accountsHost` | Data centre | the user | `accounts.zoho.com` | `accounts.zoho.com`, `accounts.zoho.eu` | The Zoho Accounts host of your data centre: United States accounts.zoho.com, Europe accounts.zoho.eu. |

- `{apiDomain}`: kept at sign-in from the token answer's `api_domain`.

- Redirect URI: `<baseUrl>/callback/zohocrm`.
- Scopes: `ZohoCRM.users.READ`, `ZohoCRM.modules.contacts.READ`, `ZohoCRM.modules.accounts.READ`, `ZohoCRM.modules.deals.READ`.
- Refresh: `https://{accountsHost}/oauth/v2/token`.
- Revoke: none declared.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.contacts.list(…)`

`GET /Contacts` · [docs](<https://www.zoho.com/crm/developer/docs/api/v8/get-records.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `fields` | query | `string` | yes | The field API names to read, comma-separated, at most 50 (Last\_Name,Email). |
| `per_page` | query | `integer` | no | 200 by default and at most. |

Yields `{ id: string; First_Name?: string; Last_Name?: string; Email?: string; Account_Name?: { name?: string; id?: string }; Owner?: { name?: string; id?: string }; Created_Time?: string; Modified_Time?: string }`.

Paged (`cursor`), read with `for await`.

### `api.contacts.get(…)`

`GET /Contacts/{id}` · [docs](<https://www.zoho.com/crm/developer/docs/api/v8/get-records.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes |  |
| `fields` | query | `string` | no | The field API names to read, comma-separated; optional for one record. |

Returns `{ data: { id: string; First_Name?: string; Last_Name?: string; Email?: string; Account_Name?: { name?: string; id?: string }; Owner?: { name?: string; id?: string }; Created_Time?: string; Modified_Time?: string }[] }`.

### `api.accounts.list(…)`

`GET /Accounts` · [docs](<https://www.zoho.com/crm/developer/docs/api/v8/get-records.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `fields` | query | `string` | yes | The field API names to read, comma-separated, at most 50 (Last\_Name,Email). |
| `per_page` | query | `integer` | no | 200 by default and at most. |

Yields `{ id: string; Account_Name?: string; Owner?: { name?: string; id?: string }; Created_Time?: string; Modified_Time?: string }`.

Paged (`cursor`), read with `for await`.

### `api.deals.list(…)`

`GET /Deals` · [docs](<https://www.zoho.com/crm/developer/docs/api/v8/get-records.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `fields` | query | `string` | yes | The field API names to read, comma-separated, at most 50 (Last\_Name,Email). |
| `per_page` | query | `integer` | no | 200 by default and at most. |

Yields `{ id: string; Deal_Name?: string; Stage?: string; Pipeline?: string; Account_Name?: { name?: string; id?: string }; Owner?: { name?: string; id?: string }; Created_Time?: string; Modified_Time?: string }`.

Paged (`cursor`), read with `for await`.
