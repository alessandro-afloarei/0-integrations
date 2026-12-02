# Close

Generated from [`src/catalogue/close.ts`](../../src/catalogue/close.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.close.com/api/overview/oauth-authentication>
- Id: `close`, imported from `0-integrations/catalogue/close`
- Categories: crm
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.close.com/api/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.close` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://app.close.com/oauth2/authorize/`; the code is exchanged at `https://api.close.com/oauth2/token/`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/close`.
- Scopes asked: `all.full_access`.
- Refresh: a grant with a refresh token is refreshed at `https://api.close.com/oauth2/token/`.
- Revoke: RFC 7009 at `https://api.close.com/oauth2/revoke/`, sending the refresh token.

### Key

Offered in place of the first sign-in by `signInWith(close, 'key')` in `entries`.

The person enters a key, sent on every call by HTTP Basic, user `{apiKey}` and an empty password: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Close organization: under Settings, then Developer, then API Keys, with the access level "Read, write, and delete". An app for other people connects with the OAuth 2 sign-in. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.contacts.list(…)`

`GET /contact/` · [docs](<https://developer.close.com/api/resources/contacts/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `lead_id` | query | a string | no | Only this lead's contacts; required without the "View All Leads" permission. |
| `_limit` | query | an integer | no | Results per page: 100 by default; the maximum varies by resource. |

Yields each record: an object with `id` (a string), `display_name` (a string), `name?` (a string), `title?` (a string), `lead_id?` (a string), `emails?` (a list, each an object with `email` (a string), `type?` (a string)), `date_created` (a string), `date_updated` (a string).

Paged (`offset`), read with `for await`.

### `api.contacts.get(…)`

`GET /contact/{id}/` · [docs](<https://developer.close.com/api/resources/contacts/get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `display_name` (a string), `name?` (a string), `title?` (a string), `lead_id?` (a string), `emails?` (a list, each an object with `email` (a string), `type?` (a string)), `date_created` (a string), `date_updated` (a string), or `null` when it is not found.

### `api.contacts.create(…)`

`POST /contact/` · [docs](<https://developer.close.com/api/resources/contacts/create>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | a string | no |  |
| `title` | body | a string | no |  |
| `emails` | body | a list, each an object with `email` (a string), `type?` (a string) | no |  |
| `lead_id` | body | a string | no | Without it, a new lead is created for the contact. |

Returns an object with `id` (a string), `display_name` (a string), `name?` (a string), `title?` (a string), `lead_id?` (a string), `emails?` (a list, each an object with `email` (a string), `type?` (a string)), `date_created` (a string), `date_updated` (a string).

### `api.contacts.update(…)`

`PUT /contact/{id}/` · [docs](<https://developer.close.com/api/resources/contacts/update>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `name` | body | a string | no |  |
| `title` | body | a string | no |  |
| `emails` | body | a list, each an object with `email` (a string), `type?` (a string) | no |  |

Returns an object with `id` (a string), `display_name` (a string), `name?` (a string), `title?` (a string), `lead_id?` (a string), `emails?` (a list, each an object with `email` (a string), `type?` (a string)), `date_created` (a string), `date_updated` (a string).

### `api.contacts.search(…)`

`POST /data/search/` · [docs](<https://developer.close.com/api/resources/advanced-filtering/search>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | body | any JSON value | yes | An `and` query holding { "type": "object\_type", "object\_type": "contact" } and the filters. Cursors expire after 30 seconds. |
| `_fields` | body | any JSON value | no | Fields per object type, such as { "contact": \["id", "display\_name", "emails"\] }; else only `id`. |
| `_limit` | body | an integer | no | Results per page: 10 by default, at most 200. |

Yields each record: an object with `id` (a string), `display_name?` (a string), `name?` (a string), `title?` (a string), `lead_id?` (a string), `emails?` (a list, each an object with `email` (a string), `type?` (a string)), `date_created?` (a string), `date_updated?` (a string).

Paged (`cursor`), read with `for await`.

### `api.leads.list(…)`

`GET /lead/` · [docs](<https://developer.close.com/api/resources/leads/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `_limit` | query | an integer | no | Results per page: 100 by default; the maximum varies by resource. |

Yields each record: an object with `id` (a string), `name?` (a string), `display_name?` (a string), `status_label?` (a string), `html_url` (a string), `url?` (a string), `date_created` (a string), `date_updated` (a string).

Paged (`offset`), read with `for await`.

### `api.opportunities.list(…)`

`GET /opportunity/` · [docs](<https://developer.close.com/api/resources/opportunities/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `lead_id` | query | a string | no |  |
| `_limit` | query | an integer | no | Results per page: 100 by default; the maximum varies by resource. |

Yields each record: an object with `id` (a string), `lead_id` (a string), `status_id` (a string), `status_type?` (a string), `value?` (an integer), `user_id` (a string), `date_created` (a string), `date_updated` (a string).

Paged (`offset`), read with `for await`.

## Webhook

HMAC-SHA256 of `{timestamp}{body}`, hex, in the `close-sig-hash` header; the key is the secret's hex decoding.
The timestamp, in the `close-sig-timestamp` header, is signed, its age not compared.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/close`.
