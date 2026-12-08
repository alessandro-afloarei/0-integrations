# Pipedrive

Generated from [`src/catalogue/pipedrive.ts`](../../src/catalogue/pipedrive.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://pipedrive.readme.io/docs/marketplace-oauth-authorization>
- Id: `pipedrive`, imported from `0-integrations/catalogue/pipedrive`
- Categories: crm
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiDomain}/api`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.pipedrive` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://oauth.pipedrive.com/oauth/authorize`; the code is exchanged at `https://oauth.pipedrive.com/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

- `{apiDomain}`: kept at sign-in from the token answer's `api_domain`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/pipedrive`.
- Scopes asked: none.
- Refresh: a grant with a refresh token is refreshed at `https://oauth.pipedrive.com/oauth/token`.
- Revoke: RFC 7009 at `https://oauth.pipedrive.com/oauth/revoke`, sending the refresh token.

### Key

Offered in place of the first sign-in by `signInWith(pipedrive, 'key')` in `entries`.

The person enters a key, sent on every call in the `x-api-token` header: nothing to refresh or revoke.

This sign-in calls `https://{companyDomain}.pipedrive.com/api`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `companyDomain` | Company domain | the person |  |  | The acme of acme.pipedrive.com. |
| `apiToken` | API token | the person, secret |  |  | For your own company: Personal preferences, API. It acts as you, with access to all your data. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.persons.list(…)`

`GET /v2/persons` · [docs](<https://developers.pipedrive.com/docs/api/v1/Persons#getPersons>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `org_id` | query | an integer | no |  |
| `limit` | query | an integer | no | 100 by default, at most 500. |

Yields each record: an object with `id` (an integer), `name?` (a string), `emails?` (a list, each an object with `value?` (a string), `primary?` (a boolean)), `org_id?` (an integer), `owner_id?` (an integer), `add_time?` (a string), `update_time?` (a string), `custom_fields?` (any JSON value).

Paged (`cursor`), read with `for await`.

### `api.persons.search(…)`

`GET /v2/persons/search` · [docs](<https://developers.pipedrive.com/docs/api/v1/Persons#searchPersons>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `term` | query | a string | yes | At least 2 characters (or 1 with exact\_match). |
| `fields` | query | a string | no | Comma-separated fields to search, such as email; all of them by default. |
| `exact_match` | query | a boolean | no |  |
| `organization_id` | query | an integer | no |  |
| `limit` | query | an integer | no | 100 by default, at most 100. |

Yields each record: an object with `result_score?` (a number), `item` (an object with `id` (an integer), `name?` (a string), `emails?` (a list, each a string), `organization?` (an object with `id?` (an integer), `name?` (a string)), `owner?` (an object with `id?` (an integer))).

Paged (`cursor`), read with `for await`.

### `api.persons.get(…)`

`GET /v2/persons/{id}` · [docs](<https://developers.pipedrive.com/docs/api/v1/Persons#getPerson>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `data` (an object with `id` (an integer), `name?` (a string), `emails?` (a list, each an object with `value?` (a string), `primary?` (a boolean)), `org_id?` (an integer), `owner_id?` (an integer), `add_time?` (a string), `update_time?` (a string), `custom_fields?` (any JSON value)), or `null` when it is not found.

### `api.persons.create(…)`

`POST /v2/persons` · [docs](<https://developers.pipedrive.com/docs/api/v1/Persons#addPerson>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | a string | yes |  |
| `emails` | body | a list, each an object with `value?` (a string), `primary?` (a boolean), `label?` (a string) | no |  |
| `org_id` | body | an integer | no |  |
| `owner_id` | body | an integer | no |  |

Returns an object with `data` (an object with `id` (an integer), `name?` (a string), `emails?` (a list, each an object with `value?` (a string), `primary?` (a boolean)), `org_id?` (an integer), `owner_id?` (an integer), `add_time?` (a string), `update_time?` (a string), `custom_fields?` (any JSON value)).

### `api.persons.update(…)`

`PATCH /v2/persons/{id}` · [docs](<https://developers.pipedrive.com/docs/api/v1/Persons#updatePerson>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |
| `name` | body | a string | no |  |
| `emails` | body | a list, each an object with `value?` (a string), `primary?` (a boolean), `label?` (a string) | no |  |
| `org_id` | body | an integer | no |  |
| `owner_id` | body | an integer | no |  |

Returns an object with `data` (an object with `id` (an integer), `name?` (a string), `emails?` (a list, each an object with `value?` (a string), `primary?` (a boolean)), `org_id?` (an integer), `owner_id?` (an integer), `add_time?` (a string), `update_time?` (a string), `custom_fields?` (any JSON value)).

### `api.organizations.list(…)`

`GET /v2/organizations` · [docs](<https://developers.pipedrive.com/docs/api/v1/Organizations#getOrganizations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 100 by default, at most 500. |

Yields each record: an object with `id` (an integer), `name?` (a string), `owner_id?` (an integer), `website?` (a string), `add_time?` (a string), `update_time?` (a string), `custom_fields?` (any JSON value).

Paged (`cursor`), read with `for await`.

### `api.deals.list(…)`

`GET /v2/deals` · [docs](<https://developers.pipedrive.com/docs/api/v1/Deals#getDeals>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `org_id` | query | an integer | no |  |
| `limit` | query | an integer | no | 100 by default, at most 500. |

Yields each record: an object with `id` (an integer), `title?` (a string), `status?` (a string), `person_id?` (an integer), `org_id?` (an integer), `add_time?` (a string), `update_time?` (a string), `custom_fields?` (any JSON value).

Paged (`cursor`), read with `for await`.

## Webhook

HTTP Basic: the `authorization` header is `Basic ` and the base64 of the secret, `user:password`.
Each delivery is deduped on the body's `meta.version`, `meta.id`; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/pipedrive`.
