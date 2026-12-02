# Zoho CRM

Generated from [`src/catalogue/zohocrm.ts`](../../src/catalogue/zohocrm.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `zohocrm`, imported from `0-integrations/catalogue/zohocrm`
- Categories: crm
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://www.zoho.com/crm/developer/docs/api/v8/multi-dc.html
- Base URL: `https://{apiDomain}/crm/v8`

## Sign-in

### OAuth 2

The person consents at `https://accounts.zoho.com/oauth/v2/auth`; the code is exchanged at `https://{accountsHost}/oauth/v2/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accountsHost` | Data centre | the person | `accounts.zoho.com` | `accounts.zoho.com`, `accounts.zoho.eu` | The Zoho Accounts host of your data centre: United States accounts.zoho.com, Europe accounts.zoho.eu. |

- Scopes asked: `ZohoCRM.users.READ`, `ZohoCRM.modules.contacts.READ`, `ZohoCRM.modules.accounts.READ`, `ZohoCRM.modules.deals.READ`.
- Refresh: a grant with a refresh token is refreshed at `https://{accountsHost}/oauth/v2/token`.
- Revoke: none declared.

```ts
import { zohocrm } from '0-integrations/catalogue/zohocrm';

// In integrations({ ... }):
entries: [zohocrm],
oauth: { zohocrm: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/zohocrm; the person starts with a form posted to https://app.example.com/api/integrations/connect/zohocrm.
const api = await app.open(zohocrm, connectionId, owner);
const answer = await api?.contacts.list({ fields: … });
```

## Operations

A key ending in `?` may be missing or null.

### `contacts.list`

`GET /Contacts` · [docs](https://www.zoho.com/crm/developer/docs/api/v8/get-records.html)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `fields` | query | a string | yes | The field API names to read, comma-separated, at most 50 (Last_Name,Email). |
| `per_page` | query | an integer | no | 200 by default and at most. |

Returns an object with `data` (a list, each an object with `id` (a string), `First_Name?` (a string), `Last_Name?` (a string), `Email?` (a string), `Account_Name?` (an object with `name?` (a string), `id?` (a string)), `Owner?` (an object with `name?` (a string), `id?` (a string)), `Created_Time?` (a string), `Modified_Time?` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `contacts.get`

`GET /Contacts/{id}` · [docs](https://www.zoho.com/crm/developer/docs/api/v8/get-records.html)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `fields` | query | a string | no | The field API names to read, comma-separated; optional for one record. |

Returns an object with `data` (a list, each an object with `id` (a string), `First_Name?` (a string), `Last_Name?` (a string), `Email?` (a string), `Account_Name?` (an object with `name?` (a string), `id?` (a string)), `Owner?` (an object with `name?` (a string), `id?` (a string)), `Created_Time?` (a string), `Modified_Time?` (a string)).

### `accounts.list`

`GET /Accounts` · [docs](https://www.zoho.com/crm/developer/docs/api/v8/get-records.html)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `fields` | query | a string | yes | The field API names to read, comma-separated, at most 50 (Last_Name,Email). |
| `per_page` | query | an integer | no | 200 by default and at most. |

Returns an object with `data` (a list, each an object with `id` (a string), `Account_Name?` (a string), `Owner?` (an object with `name?` (a string), `id?` (a string)), `Created_Time?` (a string), `Modified_Time?` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `deals.list`

`GET /Deals` · [docs](https://www.zoho.com/crm/developer/docs/api/v8/get-records.html)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `fields` | query | a string | yes | The field API names to read, comma-separated, at most 50 (Last_Name,Email). |
| `per_page` | query | an integer | no | 200 by default and at most. |

Returns an object with `data` (a list, each an object with `id` (a string), `Deal_Name?` (a string), `Stage?` (a string), `Pipeline?` (a string), `Account_Name?` (an object with `name?` (a string), `id?` (a string)), `Owner?` (an object with `name?` (a string), `id?` (a string)), `Created_Time?` (a string), `Modified_Time?` (a string)).

Paged (`page`): a walk reads the records at `data`.
