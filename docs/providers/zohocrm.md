# Zoho CRM

Generated from [`src/catalogue/zohocrm.ts`](../../src/catalogue/zohocrm.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://www.zoho.com/crm/developer/docs/api/v8/multi-dc.html>
- Id: `zohocrm`, imported from `0-integrations/catalogue/zohocrm`
- Categories: crm
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiDomain}/crm/v8`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.zohocrm` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://accounts.zoho.com/oauth/v2/auth`; the code is exchanged at `https://{accountsHost}/oauth/v2/token`; the access token is sent on every call in the `authorization` header as `Zoho-oauthtoken {token}`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accountsHost` | Data centre | the person | `accounts.zoho.com` | `accounts.zoho.com`, `accounts.zoho.eu` | The Zoho Accounts host of your data centre: United States accounts.zoho.com, Europe accounts.zoho.eu. |

- `{apiDomain}`: kept at sign-in from the token answer's `api_domain`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/zohocrm`.
- Scopes asked: `ZohoCRM.users.READ`, `ZohoCRM.modules.contacts.READ`, `ZohoCRM.modules.accounts.READ`, `ZohoCRM.modules.deals.READ`.
- Refresh: a grant with a refresh token is refreshed at `https://{accountsHost}/oauth/v2/token`.
- Revoke: none declared.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.contacts.list(…)`

`GET /Contacts` · [docs](<https://www.zoho.com/crm/developer/docs/api/v8/get-records.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `fields` | query | a string | yes | The field API names to read, comma-separated, at most 50 (Last\_Name,Email). |
| `per_page` | query | an integer | no | 200 by default and at most. |

Yields each record: an object with `id` (a string), `First_Name?` (a string), `Last_Name?` (a string), `Email?` (a string), `Account_Name?` (an object with `name?` (a string), `id?` (a string)), `Owner?` (an object with `name?` (a string), `id?` (a string)), `Created_Time?` (a string), `Modified_Time?` (a string).

Paged (`cursor`), read with `for await`.

### `api.contacts.get(…)`

`GET /Contacts/{id}` · [docs](<https://www.zoho.com/crm/developer/docs/api/v8/get-records.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `fields` | query | a string | no | The field API names to read, comma-separated; optional for one record. |

Returns an object with `data` (a list, each an object with `id` (a string), `First_Name?` (a string), `Last_Name?` (a string), `Email?` (a string), `Account_Name?` (an object with `name?` (a string), `id?` (a string)), `Owner?` (an object with `name?` (a string), `id?` (a string)), `Created_Time?` (a string), `Modified_Time?` (a string)).

### `api.accounts.list(…)`

`GET /Accounts` · [docs](<https://www.zoho.com/crm/developer/docs/api/v8/get-records.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `fields` | query | a string | yes | The field API names to read, comma-separated, at most 50 (Last\_Name,Email). |
| `per_page` | query | an integer | no | 200 by default and at most. |

Yields each record: an object with `id` (a string), `Account_Name?` (a string), `Owner?` (an object with `name?` (a string), `id?` (a string)), `Created_Time?` (a string), `Modified_Time?` (a string).

Paged (`cursor`), read with `for await`.

### `api.deals.list(…)`

`GET /Deals` · [docs](<https://www.zoho.com/crm/developer/docs/api/v8/get-records.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `fields` | query | a string | yes | The field API names to read, comma-separated, at most 50 (Last\_Name,Email). |
| `per_page` | query | an integer | no | 200 by default and at most. |

Yields each record: an object with `id` (a string), `Deal_Name?` (a string), `Stage?` (a string), `Pipeline?` (a string), `Account_Name?` (an object with `name?` (a string), `id?` (a string)), `Owner?` (an object with `name?` (a string), `id?` (a string)), `Created_Time?` (a string), `Modified_Time?` (a string).

Paged (`cursor`), read with `for await`.
