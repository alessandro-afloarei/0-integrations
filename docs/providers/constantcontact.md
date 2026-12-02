# Constant Contact

Generated from [`src/catalogue/constantcontact.ts`](../../src/catalogue/constantcontact.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://v3.developer.constantcontact.com/api_guide/oauth2-authorization/server-flow>
- Id: `constantcontact`, imported from `0-integrations/catalogue/constantcontact`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.cc.email/v3`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.constantcontact` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://authz.constantcontact.com/oauth2/default/v1/authorize`; the code is exchanged at `https://authz.constantcontact.com/oauth2/default/v1/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/constantcontact`.
- Scopes asked: `account_read`, `contact_data`, `campaign_data`, `offline_access`.
- Refresh: a grant with a refresh token is refreshed at `https://authz.constantcontact.com/oauth2/default/v1/token`.
- Revoke: none declared.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.contactLists.list(…)`

`GET /contact_lists` · [docs](<https://v3.developer.constantcontact.com/api_guide/contact-lists/lists-get-all>)

Yields each record: an object with `list_id` (a string), `name` (a string), `description?` (a string), `favorite?` (a boolean), `created_at?` (a string), `updated_at?` (a string).

Paged (`nextUrl`), read with `for await`.

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://v3.developer.constantcontact.com/api_guide/contacts/contacts-get-collection>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no | An exact email address. |
| `lists` | query | a string | no | Comma-separated list\_id values, up to 25: members of any of them. |
| `status` | query | a string | no | Comma-separated: all, active, deleted, not\_set, pending\_confirmation, temp\_hold, unsubscribed. Contacts not deleted by default. |
| `limit` | query | an integer | no | Results a page, 1 to 500; 50 by default. |

Yields each record: an object with `contact_id` (a string), `email_address?` (an object with `address` (a string), `permission_to_send?` (a string), `confirm_status?` (a string)), `first_name?` (a string), `last_name?` (a string), `company_name?` (a string), `created_at?` (a string), `updated_at?` (a string).

Paged (`nextUrl`), read with `for await`.

### `api.contacts.get(…)`

`GET /contacts/{contact_id}` · [docs](<https://v3.developer.constantcontact.com/api_guide/contacts/contacts-get-one>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contact_id` | path | a string | yes |  |

Returns an object with `contact_id` (a string), `email_address?` (an object with `address` (a string), `permission_to_send?` (a string), `confirm_status?` (a string)), `first_name?` (a string), `last_name?` (a string), `company_name?` (a string), `created_at?` (a string), `updated_at?` (a string), or `null` when it is not found.

### `api.contacts.create(…)`

`POST /contacts` · [docs](<https://v3.developer.constantcontact.com/api_guide/contacts/contacts-post-one>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `create_source` | body | a string, one of `Contact`, `Account` | yes | Who added the contact, which the page asks an integration to state accurately. Account sends no welcome or confirm opt-in email; Contact may send either. |
| `email_address` | body | an object with `address` (a string), `permission_to_send?` (a string) | no | permission\_to\_send: explicit, implicit, not\_set, pending\_confirmation, temp\_hold or unsubscribed. Only with the contact's explicit permission: the page forbids opting a contact back in "without his or her own action and consent". |
| `first_name` | body | a string | no |  |
| `last_name` | body | a string | no |  |
| `company_name` | body | a string | no |  |
| `list_memberships` | body | a list, each a string | no | list\_id values to subscribe the contact to, up to 50. |

Give every argument of at least one set: `email_address`; or `first_name`; or `last_name`.

Returns an object with `contact_id` (a string), `email_address?` (an object with `address` (a string), `permission_to_send?` (a string), `confirm_status?` (a string)), `first_name?` (a string), `last_name?` (a string), `company_name?` (a string), `created_at?` (a string), `updated_at?` (a string).

### `api.emailCampaigns.list(…)`

`GET /emails` · [docs](<https://v3.developer.constantcontact.com/api_guide/email-campaigns/email-campaigns-collection>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | Results a page, 1 to 500; 50 by default. |

Yields each record: an object with `campaign_id` (a string), `name?` (a string), `current_status?` (a string), `type?` (a string), `created_at?` (a string), `updated_at?` (a string).

Paged (`nextUrl`), read with `for await`.

### `api.emailCampaigns.get(…)`

`GET /emails/{campaign_id}` · [docs](<https://v3.developer.constantcontact.com/api_guide/email-campaigns/email-campaign-id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `campaign_id` | path | a string | yes |  |

Returns an object with `campaign_id` (a string), `name?` (a string), `current_status?` (a string), `type?` (a string), `created_at?` (a string), `updated_at?` (a string), or `null` when it is not found.
