# Constant Contact

Generated from [`src/catalogue/constantcontact.ts`](../../src/catalogue/constantcontact.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `constantcontact`, imported from `0-integrations/catalogue/constantcontact`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://v3.developer.constantcontact.com/api_guide/oauth2-authorization/server-flow
- Base URL: `https://api.cc.email/v3`

## Sign-in

### OAuth 2

The person consents at `https://authz.constantcontact.com/oauth2/default/v1/authorize`; the code is exchanged at `https://authz.constantcontact.com/oauth2/default/v1/token`.

- Scopes asked: `account_read`, `contact_data`, `campaign_data`, `offline_access`.
- Refresh: a grant with a refresh token is refreshed at `https://authz.constantcontact.com/oauth2/default/v1/token`.
- Revoke: none declared.

```ts
import { constantcontact } from '0-integrations/catalogue/constantcontact';

// In integrations({ ... }):
entries: [constantcontact],
oauth: { constantcontact: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/constantcontact; the person starts with a form posted to https://app.example.com/api/integrations/connect/constantcontact.
const api = await app.open(constantcontact, connectionId, owner);
const answer = await api?.contactLists.list();
```

## Operations

A key ending in `?` may be missing or null.

### `contactLists.list`

`GET /contact_lists` · [docs](https://v3.developer.constantcontact.com/api_guide/contact-lists/lists-get-all)

Returns an object with `lists` (a list, each an object with `list_id` (a string), `name` (a string), `description?` (a string), `favorite?` (a boolean), `created_at?` (a string), `updated_at?` (a string)).

Paged (`nextUrl`): a walk reads the records at `lists`.

### `contacts.list`

`GET /contacts` · [docs](https://v3.developer.constantcontact.com/api_guide/contacts/contacts-get-collection)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no | An exact email address. |
| `lists` | query | a string | no | Comma-separated list_id values, up to 25: members of any of them. |
| `status` | query | a string | no | Comma-separated: all, active, deleted, not_set, pending_confirmation, temp_hold, unsubscribed. Contacts not deleted by default. |
| `limit` | query | an integer | no | Results a page, 1 to 500; 50 by default. |

Returns an object with `contacts` (a list, each an object with `contact_id` (a string), `email_address?` (an object with `address` (a string), `permission_to_send?` (a string), `confirm_status?` (a string)), `first_name?` (a string), `last_name?` (a string), `company_name?` (a string), `created_at?` (a string), `updated_at?` (a string)).

Paged (`nextUrl`): a walk reads the records at `contacts`.

### `contacts.get`

`GET /contacts/{contact_id}` · [docs](https://v3.developer.constantcontact.com/api_guide/contacts/contacts-get-one)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contact_id` | path | a string | yes |  |

Returns an object with `contact_id` (a string), `email_address?` (an object with `address` (a string), `permission_to_send?` (a string), `confirm_status?` (a string)), `first_name?` (a string), `last_name?` (a string), `company_name?` (a string), `created_at?` (a string), `updated_at?` (a string), or null when it is not found.

### `contacts.create`

`POST /contacts` · [docs](https://v3.developer.constantcontact.com/api_guide/contacts/contacts-post-one)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `create_source` | body | a string, one of `Contact`, `Account` | yes | Who added the contact, which the page asks an integration to state accurately. Account sends no welcome or confirm opt-in email; Contact may send either. |
| `email_address` | body | an object with `address` (a string), `permission_to_send?` (a string) | no | permission_to_send: explicit, implicit, not_set, pending_confirmation, temp_hold or unsubscribed. Only with the contact's explicit permission: the page forbids opting a contact back in "without his or her own action and consent". |
| `first_name` | body | a string | no |  |
| `last_name` | body | a string | no |  |
| `company_name` | body | a string | no |  |
| `list_memberships` | body | a list, each a string | no | list_id values to subscribe the contact to, up to 50. |

Give every argument of at least one set: `email_address`; or `first_name`; or `last_name`.

Returns an object with `contact_id` (a string), `email_address?` (an object with `address` (a string), `permission_to_send?` (a string), `confirm_status?` (a string)), `first_name?` (a string), `last_name?` (a string), `company_name?` (a string), `created_at?` (a string), `updated_at?` (a string).

### `emailCampaigns.list`

`GET /emails` · [docs](https://v3.developer.constantcontact.com/api_guide/email-campaigns/email-campaigns-collection)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | Results a page, 1 to 500; 50 by default. |

Returns an object with `campaigns` (a list, each an object with `campaign_id` (a string), `name?` (a string), `current_status?` (a string), `type?` (a string), `created_at?` (a string), `updated_at?` (a string)).

Paged (`nextUrl`): a walk reads the records at `campaigns`.

### `emailCampaigns.get`

`GET /emails/{campaign_id}` · [docs](https://v3.developer.constantcontact.com/api_guide/email-campaigns/email-campaign-id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `campaign_id` | path | a string | yes |  |

Returns an object with `campaign_id` (a string), `name?` (a string), `current_status?` (a string), `type?` (a string), `created_at?` (a string), `updated_at?` (a string), or null when it is not found.
