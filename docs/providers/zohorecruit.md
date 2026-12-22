# Zoho Recruit

Generated from [`src/catalogue/zohorecruit.ts`](../../src/catalogue/zohorecruit.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://www.zoho.com/recruit/developer-guide/apiv2/multi-dc.html>
- Import: `import { zohorecruit } from '0-integrations/catalogue/zohorecruit'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiDomain}/recruit/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.zohorecruit` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://accounts.zoho.com/oauth/v2/auth`; the code is exchanged at `https://{accountsHost}/oauth/v2/token`; the access token is sent in the `authorization` header as `Zoho-oauthtoken {token}`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accountsHost` | Data centre | the user | `accounts.zoho.com` | `accounts.zoho.com`, `accounts.zoho.eu` | The Zoho Accounts host of your data centre: United States accounts.zoho.com, Europe accounts.zoho.eu. |

- `{apiDomain}`: kept at sign-in from the token answer's `api_domain`.

Before consenting, the user reads: “It can also read candidates' addresses and salaries and users' dates of birth, and download the files attached to candidates and job openings.”

- Redirect URI: `<baseUrl>/callback/zohorecruit`.
- Scopes: `ZohoRecruit.users.READ`, `ZohoRecruit.modules.candidate.READ`, `ZohoRecruit.modules.jobopening.READ`, `ZohoRecruit.settings.stage.READ`.
- Refresh: `https://{accountsHost}/oauth/v2/token`.
- Revoke: none declared.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.candidates.list(…)`

`GET /Candidates` · [docs](<https://www.zoho.com/recruit/developer-guide/apiv2/get-records.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | 200 by default and at most. |

Yields `{ id: unknown; First_Name?: string; Last_Name?: string; Email?: string; Mobile?: string; Current_Job_Title?: string; Current_Employer?: string }`.

Paged (`page`), read with `for await`.

### `api.candidates.get(…)`

`GET /Candidates/{id}` · [docs](<https://www.zoho.com/recruit/developer-guide/apiv2/get-records.html>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ data: { id: unknown; First_Name?: string; Last_Name?: string; Email?: string; Mobile?: string; Current_Job_Title?: string; Current_Employer?: string }[] }`.

### `api.jobOpenings.list(…)`

`GET /Job_Openings` · [docs](<https://www.zoho.com/recruit/developer-guide/apiv2/get-records.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | 200 by default and at most. |

Yields `{ id: unknown; Potential_Name?: string; Job_Opening_Status?: string; Job_Type?: string; Target_Date?: string; Remote_Job?: boolean; Department_Name?: { id?: unknown; name?: string } }`.

Paged (`page`), read with `for await`.

### `api.jobOpenings.get(…)`

`GET /Job_Openings/{id}` · [docs](<https://www.zoho.com/recruit/developer-guide/apiv2/get-records.html>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ data: { id: unknown; Potential_Name?: string; Job_Opening_Status?: string; Job_Type?: string; Target_Date?: string; Remote_Job?: boolean; Department_Name?: { id?: unknown; name?: string } }[] }`.

### `api.users.list(…)`

`GET /users` · [docs](<https://www.zoho.com/recruit/developer-guide/apiv2/get-users.html>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `type` | query | `string` (`AllUsers`, `ActiveUsers`, `DeactiveUsers`, `ConfirmedUsers`, `NotConfirmedUsers`, `DeletedUsers`, `ActiveConfirmedUsers`, `AdminUsers`, `ActiveConfirmedAdmins`, `CurrentUser`) | no |

Returns `{ users: { id: unknown; full_name?: string; email?: string; status?: string; confirm?: boolean; role?: { id?: unknown; name?: string }; profile?: { id?: unknown; name?: string } }[] }`.

### `api.stages.list(…)`

`GET /settings/stages` · [docs](<https://www.zoho.com/recruit/developer-guide/apiv2/get-all-stages.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | 200 by default and at most. |

Yields `{ id: unknown; name?: string; system_name?: string; sequence?: integer; color?: string; status?: { id: unknown; display_value?: string; actual_value?: string; is_system?: boolean }[] }`; empty 204 ends the walk.

Paged (`page`), read with `for await`.
