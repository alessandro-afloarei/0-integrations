# Pipedrive

Generated from [`src/catalogue/pipedrive.ts`](../../src/catalogue/pipedrive.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://pipedrive.readme.io/docs/marketplace-oauth-authorization>
- Import: `import { pipedrive } from '0-integrations/catalogue/pipedrive'`
- Categories: crm
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Typed module: [`0-integrations/pipedrive`](../modules/pipedrive.md)
- Base URL: `https://{apiDomain}/api`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.pipedrive` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://oauth.pipedrive.com/oauth/authorize`; the code is exchanged at `https://oauth.pipedrive.com/oauth/token`; the access token is sent as a Bearer token in `authorization`.

- `{apiDomain}`: kept at sign-in from the token answer's `api_domain`.

- Redirect URI: `<baseUrl>/callback/pipedrive`.
- Scopes: none.
- Refresh: `https://oauth.pipedrive.com/oauth/token`.
- Revoke: RFC 7009 at `https://oauth.pipedrive.com/oauth/revoke`, sending refresh token.

### Key

Use `signInWith(pipedrive, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call in the `x-api-token` header; nothing to refresh or revoke.

This sign-in calls `https://{companyDomain}.pipedrive.com/api`.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `companyDomain` | Company domain | the user | The acme of acme.pipedrive.com. |
| `apiToken` | API token | the user, secret | For your own company: Personal preferences, API. It acts as you, with access to all your data. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.persons.list(…)`

`GET /v2/persons` · [docs](<https://developers.pipedrive.com/docs/api/v1/Persons#getPersons>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `org_id` | query | `integer` | no |  |
| `limit` | query | `integer` | no | 100 by default, at most 500. |
| `updated_since` | query | `string` | no | RFC 3339 with no fractional seconds, such as 2025-01-01T10:20:00Z. |

Yields `{ id: integer; name?: string; emails?: { value?: string; primary?: boolean }[]; org_id?: integer; owner_id?: integer; add_time?: string; update_time?: string; custom_fields?: unknown }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `updated_since`.

### `api.persons.search(…)`

`GET /v2/persons/search` · [docs](<https://developers.pipedrive.com/docs/api/v1/Persons#searchPersons>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `term` | query | `string` | yes | At least 2 characters (or 1 with exact\_match). |
| `fields` | query | `string` | no | Comma-separated fields to search, such as email; all of them by default. |
| `exact_match` | query | `boolean` | no |  |
| `organization_id` | query | `integer` | no |  |
| `limit` | query | `integer` | no | 100 by default, at most 100. |

Yields `{ result_score?: number; item: { id: integer; name?: string; emails?: string[]; organization?: { id?: integer; name?: string }; owner?: { id?: integer } } }`.

Paged (`cursor`), read with `for await`.

### `api.persons.get(…)`

`GET /v2/persons/{id}` · [docs](<https://developers.pipedrive.com/docs/api/v1/Persons#getPerson>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `integer` | yes |

Returns `{ data: { id: integer; name?: string; emails?: { value?: string; primary?: boolean }[]; org_id?: integer; owner_id?: integer; add_time?: string; update_time?: string; custom_fields?: unknown } }` (or `null` on 404).

### `api.persons.create(…)`

`POST /v2/persons` · [docs](<https://developers.pipedrive.com/docs/api/v1/Persons#addPerson>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `name` | body | `string` | yes |
| `emails` | body | `{ value?: string; primary?: boolean; label?: string }[]` | no |
| `org_id` | body | `integer` | no |
| `owner_id` | body | `integer` | no |

Returns `{ data: { id: integer; name?: string; emails?: { value?: string; primary?: boolean }[]; org_id?: integer; owner_id?: integer; add_time?: string; update_time?: string; custom_fields?: unknown } }`.

### `api.persons.update(…)`

`PATCH /v2/persons/{id}` · [docs](<https://developers.pipedrive.com/docs/api/v1/Persons#updatePerson>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `integer` | yes |
| `name` | body | `string` | no |
| `emails` | body | `{ value?: string; primary?: boolean; label?: string }[]` | no |
| `org_id` | body | `integer` | no |
| `owner_id` | body | `integer` | no |

Returns `{ data: { id: integer; name?: string; emails?: { value?: string; primary?: boolean }[]; org_id?: integer; owner_id?: integer; add_time?: string; update_time?: string; custom_fields?: unknown } }`.

### `api.organizations.list(…)`

`GET /v2/organizations` · [docs](<https://developers.pipedrive.com/docs/api/v1/Organizations#getOrganizations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 100 by default, at most 500. |
| `updated_since` | query | `string` | no | RFC 3339 with no fractional seconds, such as 2025-01-01T10:20:00Z. |

Yields `{ id: integer; name?: string; owner_id?: integer; website?: string; add_time?: string; update_time?: string; custom_fields?: unknown }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `updated_since`.

### `api.deals.list(…)`

`GET /v2/deals` · [docs](<https://developers.pipedrive.com/docs/api/v1/Deals#getDeals>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `org_id` | query | `integer` | no |  |
| `limit` | query | `integer` | no | 100 by default, at most 500. |
| `updated_since` | query | `string` | no | RFC 3339 with no fractional seconds, such as 2025-01-01T10:20:00Z. |

Yields `{ id: integer; title?: string; status?: string; person_id?: integer; org_id?: integer; add_time?: string; update_time?: string; custom_fields?: unknown }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `updated_since`.

### `api.stages.list(…)`

`GET /v2/stages` · [docs](<https://developers.pipedrive.com/docs/api/v1/Stages#getStages>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pipeline_id` | query | `integer` | no |  |
| `limit` | query | `integer` | no | 100 by default, at most 500. |

Yields `{ id: integer; name?: string; order_nr?: integer; pipeline_id?: integer; deal_probability?: integer; is_deleted?: boolean; add_time?: string; update_time?: string }`.

Paged (`cursor`), read with `for await`.

### `api.activities.list(…)`

`GET /v2/activities` · [docs](<https://developers.pipedrive.com/docs/api/v1/Activities#getActivities>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `owner_id` | query | `integer` | no |  |
| `deal_id` | query | `integer` | no |  |
| `person_id` | query | `integer` | no |  |
| `org_id` | query | `integer` | no |  |
| `done` | query | `boolean` | no |  |
| `limit` | query | `integer` | no | 100 by default, at most 500. |
| `updated_since` | query | `string` | no | RFC 3339 with no fractional seconds, such as 2025-01-01T10:20:00Z. |

Yields `{ id: integer; subject?: string; type?: string; done?: boolean; due_date?: string; owner_id?: integer; person_id?: integer; org_id?: integer; deal_id?: integer; add_time?: string; update_time?: string }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `updated_since`.

## Webhook

HTTP Basic: `authorization` is `Basic ` + base64(`user:password`). A delivery that names its account (`meta.company_id`, `meta.webhook_owner_id`) is also let in with that account's own password: `accountSecret`.
Deduped on body `meta.company_id`, `meta.webhook_owner_id`, `meta.version`, `meta.id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/pipedrive`.
