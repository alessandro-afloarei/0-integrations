# Zoho Recruit

Generated from [`src/catalogue/zohorecruit.ts`](../../src/catalogue/zohorecruit.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://www.zoho.com/recruit/developer-guide/apiv2/multi-dc.html>
- Id: `zohorecruit`, imported from `0-integrations/catalogue/zohorecruit`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiDomain}/recruit/v2`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.zohorecruit` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://accounts.zoho.com/oauth/v2/auth`; the code is exchanged at `https://{accountsHost}/oauth/v2/token`; the access token is sent on every call in the `authorization` header as `Zoho-oauthtoken {token}`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accountsHost` | Data centre | the person | `accounts.zoho.com` | `accounts.zoho.com`, `accounts.zoho.eu` | The Zoho Accounts host of your data centre: United States accounts.zoho.com, Europe accounts.zoho.eu. |

- `{apiDomain}`: kept at sign-in from the token answer's `api_domain`.

Before consenting, the person reads: “It can also read candidates' addresses and salaries and users' dates of birth, and download the files attached to candidates and job openings.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/zohorecruit`.
- Scopes asked: `ZohoRecruit.users.READ`, `ZohoRecruit.modules.candidate.READ`, `ZohoRecruit.modules.jobopening.READ`, `ZohoRecruit.settings.stage.READ`.
- Refresh: a grant with a refresh token is refreshed at `https://{accountsHost}/oauth/v2/token`.
- Revoke: none declared.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.candidates.list(…)`

`GET /Candidates` · [docs](<https://www.zoho.com/recruit/developer-guide/apiv2/get-records.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 200 by default and at most. |

Yields each record: an object with `id` (any JSON value), `First_Name?` (a string), `Last_Name?` (a string), `Email?` (a string), `Mobile?` (a string), `Current_Job_Title?` (a string), `Current_Employer?` (a string).

Paged (`page`), read with `for await`.

### `api.candidates.get(…)`

`GET /Candidates/{id}` · [docs](<https://www.zoho.com/recruit/developer-guide/apiv2/get-records.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (a list, each an object with `id` (any JSON value), `First_Name?` (a string), `Last_Name?` (a string), `Email?` (a string), `Mobile?` (a string), `Current_Job_Title?` (a string), `Current_Employer?` (a string)).

### `api.jobOpenings.list(…)`

`GET /Job_Openings` · [docs](<https://www.zoho.com/recruit/developer-guide/apiv2/get-records.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 200 by default and at most. |

Yields each record: an object with `id` (any JSON value), `Potential_Name?` (a string), `Job_Opening_Status?` (a string), `Job_Type?` (a string), `Target_Date?` (a string), `Remote_Job?` (a boolean), `Department_Name?` (an object with `id?` (any JSON value), `name?` (a string)).

Paged (`page`), read with `for await`.

### `api.jobOpenings.get(…)`

`GET /Job_Openings/{id}` · [docs](<https://www.zoho.com/recruit/developer-guide/apiv2/get-records.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (a list, each an object with `id` (any JSON value), `Potential_Name?` (a string), `Job_Opening_Status?` (a string), `Job_Type?` (a string), `Target_Date?` (a string), `Remote_Job?` (a boolean), `Department_Name?` (an object with `id?` (any JSON value), `name?` (a string))).

### `api.users.list(…)`

`GET /users` · [docs](<https://www.zoho.com/recruit/developer-guide/apiv2/get-users.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `type` | query | a string, one of `AllUsers`, `ActiveUsers`, `DeactiveUsers`, `ConfirmedUsers`, `NotConfirmedUsers`, `DeletedUsers`, `ActiveConfirmedUsers`, `AdminUsers`, `ActiveConfirmedAdmins`, `CurrentUser` | no |  |

Returns an object with `users` (a list, each an object with `id` (any JSON value), `full_name?` (a string), `email?` (a string), `status?` (a string), `confirm?` (a boolean), `role?` (an object with `id?` (any JSON value), `name?` (a string)), `profile?` (an object with `id?` (any JSON value), `name?` (a string))).

### `api.stages.list(…)`

`GET /settings/stages` · [docs](<https://www.zoho.com/recruit/developer-guide/apiv2/get-all-stages.html>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 200 by default and at most. |

Yields each record: an object with `id` (any JSON value), `name?` (a string), `system_name?` (a string), `sequence?` (an integer), `color?` (a string), `status?` (a list, each an object with `id` (any JSON value), `display_value?` (a string), `actual_value?` (a string), `is_system?` (a boolean)); an empty 204 ends the walk with no record.

Paged (`page`), read with `for await`.
