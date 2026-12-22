# Constant Contact

Generated from [`src/catalogue/constantcontact.ts`](../../src/catalogue/constantcontact.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://v3.developer.constantcontact.com/api_guide/oauth2-authorization/server-flow>
- Import: `import { constantcontact } from '0-integrations/catalogue/constantcontact'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.cc.email/v3`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.constantcontact` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://authz.constantcontact.com/oauth2/default/v1/authorize`; the code is exchanged at `https://authz.constantcontact.com/oauth2/default/v1/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/constantcontact`.
- Scopes: `account_read`, `contact_data`, `campaign_data`, `offline_access`.
- Refresh: `https://authz.constantcontact.com/oauth2/default/v1/token`.
- Revoke: none declared.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.contactLists.list(…)`

`GET /contact_lists` · [docs](<https://v3.developer.constantcontact.com/api_guide/contact-lists/lists-get-all>)

Yields `{ list_id: string; name: string; description?: string; favorite?: boolean; created_at?: string; updated_at?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://v3.developer.constantcontact.com/api_guide/contacts/contacts-get-collection>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | `string` | no | An exact email address. |
| `lists` | query | `string` | no | Comma-separated list\_id values, up to 25: members of any of them. |
| `status` | query | `string` | no | Comma-separated: all, active, deleted, not\_set, pending\_confirmation, temp\_hold, unsubscribed. Contacts not deleted by default. |
| `limit` | query | `integer` | no | Results a page, 1 to 500; 50 by default. |

Yields `{ contact_id: string; email_address?: { address: string; permission_to_send?: string; confirm_status?: string }; first_name?: string; last_name?: string; company_name?: string; created_at?: string; updated_at?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.contacts.get(…)`

`GET /contacts/{contact_id}` · [docs](<https://v3.developer.constantcontact.com/api_guide/contacts/contacts-get-one>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `contact_id` | path | `string` | yes |

Returns `{ contact_id: string; email_address?: { address: string; permission_to_send?: string; confirm_status?: string }; first_name?: string; last_name?: string; company_name?: string; created_at?: string; updated_at?: string }` (or `null` on 404).

### `api.contacts.create(…)`

`POST /contacts` · [docs](<https://v3.developer.constantcontact.com/api_guide/contacts/contacts-post-one>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `create_source` | body | `string` (`Contact`, `Account`) | yes | Who added the contact, which the page asks an integration to state accurately. Account sends no welcome or confirm opt-in email; Contact may send either. |
| `email_address` | body | `{ address: string; permission_to_send?: string }` | no | permission\_to\_send: explicit, implicit, not\_set, pending\_confirmation, temp\_hold or unsubscribed. Only with the contact's explicit permission: the page forbids opting a contact back in "without his or her own action and consent". |
| `first_name` | body | `string` | no |  |
| `last_name` | body | `string` | no |  |
| `company_name` | body | `string` | no |  |
| `list_memberships` | body | `string[]` | no | list\_id values to subscribe the contact to, up to 50. |

Require at least one set: `email_address`; or `first_name`; or `last_name`.

Returns `{ contact_id: string; email_address?: { address: string; permission_to_send?: string; confirm_status?: string }; first_name?: string; last_name?: string; company_name?: string; created_at?: string; updated_at?: string }`.

### `api.emailCampaigns.list(…)`

`GET /emails` · [docs](<https://v3.developer.constantcontact.com/api_guide/email-campaigns/email-campaigns-collection>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | Results a page, 1 to 500; 50 by default. |

Yields `{ campaign_id: string; name?: string; current_status?: string; type?: string; created_at?: string; updated_at?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.emailCampaigns.get(…)`

`GET /emails/{campaign_id}` · [docs](<https://v3.developer.constantcontact.com/api_guide/email-campaigns/email-campaign-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `campaign_id` | path | `string` | yes |

Returns `{ campaign_id: string; name?: string; current_status?: string; type?: string; created_at?: string; updated_at?: string }` (or `null` on 404).
