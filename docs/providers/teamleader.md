# Teamleader Focus

Generated from [`src/catalogue/teamleader.ts`](../../src/catalogue/teamleader.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.focus.teamleader.eu/docs/authentication>
- Id: `teamleader`, imported from `0-integrations/catalogue/teamleader`
- Categories: crm
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.focus.teamleader.eu`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.teamleader` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://focus.teamleader.eu/oauth2/authorize`; the code is exchanged at `https://focus.teamleader.eu/oauth2/access_token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/teamleader`.
- Scopes asked: none.
- Refresh: a grant with a refresh token is refreshed at `https://focus.teamleader.eu/oauth2/access_token`.
- Revoke: none declared.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.contacts.list(…)`

`POST /contacts.list` · [docs](<https://developer.focus.teamleader.eu/docs/api/contacts-list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | body | an object with `email?` (an object with `type` (a string), `email` (a string)), `company_id?` (a string), `term?` (a string), `updated_since?` (a string) | no | email: { type: "primary", email }; term searches names, email and telephone. |
| `page` | body | an object with `size?` (a number) | no | size: 20 by default. |

Yields each record: an object with `id` (a string), `first_name?` (a string), `last_name?` (a string), `status?` (a string), `emails?` (a list, each an object with `type?` (a string), `email?` (a string)), `web_url?` (a string), `added_at?` (a string), `updated_at?` (a string).

Paged (`page`), read with `for await`.

### `api.contacts.get(…)`

`POST /contacts.info` · [docs](<https://developer.focus.teamleader.eu/docs/api/contacts-info>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | body | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `first_name?` (a string), `last_name?` (a string), `status?` (a string), `emails?` (a list, each an object with `type?` (a string), `email?` (a string)), `web_url?` (a string), `added_at?` (a string), `updated_at?` (a string)).

### `api.contacts.create(…)`

`POST /contacts.add` · [docs](<https://developer.focus.teamleader.eu/docs/api/contacts-add>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `last_name` | body | a string | yes |  |
| `first_name` | body | a string | no |  |
| `emails` | body | a list, each an object with `type` (a string), `email` (a string) | no | Each type is primary. |

Returns an object with `data` (an object with `id` (a string), `type?` (a string)).

### `api.contacts.update(…)`

`POST /contacts.update` · [docs](<https://developer.focus.teamleader.eu/docs/api/contacts-update>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | body | a string | yes |  |
| `first_name` | body | a string | no |  |
| `last_name` | body | a string | no |  |
| `emails` | body | a list, each an object with `type` (a string), `email` (a string) | no | Each type is primary. |

Returns the answer as the provider sends it, or `null` when it is empty.

### `api.companies.list(…)`

`POST /companies.list` · [docs](<https://developer.focus.teamleader.eu/docs/api/companies-list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | body | an object with `term?` (a string), `updated_since?` (a string) | no |  |
| `page` | body | an object with `size?` (a number) | no | size: 20 by default. |

Yields each record: an object with `id` (a string), `name?` (a string), `status?` (a string), `website?` (a string), `web_url?` (a string), `added_at?` (a string), `updated_at?` (a string).

Paged (`page`), read with `for await`.

### `api.deals.list(…)`

`POST /deals.list` · [docs](<https://developer.focus.teamleader.eu/docs/api/deals-list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page` | body | an object with `size?` (a number) | no | size: 20 by default. |

Yields each record: an object with `id` (a string), `title?` (a string), `status?` (a string), `lead?` (an object with `customer?` (an object with `type?` (a string), `id?` (a string))), `estimated_value?` (an object with `amount?` (a number), `currency?` (a string)), `web_url?` (a string), `created_at?` (a string), `updated_at?` (a string).

Paged (`page`), read with `for await`.
