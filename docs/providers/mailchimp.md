# Mailchimp

Generated from [`src/catalogue/mailchimp.ts`](../../src/catalogue/mailchimp.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://mailchimp.com/developer/marketing/api-concepts/authentication/>
- Import: `import { mailchimp } from '0-integrations/catalogue/mailchimp'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.mailchimp.com/3.0`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.mailchimp` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://login.mailchimp.com/oauth2/authorize`; the code is exchanged at `https://login.mailchimp.com/oauth2/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/mailchimp`.
- Scopes: none.
- Refresh: `https://login.mailchimp.com/oauth2/token`.
- Revoke: none declared.

### Key

Use `signInWith(mailchimp, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | For your own Mailchimp account: Mailchimp strongly discourages asking people to paste their API key, and an app for someone else's account connects with the OAuth 2 sign-in. A key has full access to the account that created it. Make it as an admin user: the user's role and the account's plan bound what it can do. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.lists.list(…)`

`GET /lists` · [docs](<https://mailchimp.com/developer/marketing/api/lists/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `count` | query | `integer` | no | 10 by default, at most 1000. |

Yields `{ id: string; name?: string; date_created?: string; double_optin?: boolean; has_welcome?: boolean; subscribe_url_short?: string }`.

Paged (`offset`), read with `for await`.

### `api.members.list(…)`

`GET /lists/{list_id}/members` · [docs](<https://mailchimp.com/developer/marketing/api/lists/members/list-members>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `list_id` | path | `string` | yes |  |
| `count` | query | `integer` | no | 10 by default, at most 1000. |
| `status` | query | `string` (`subscribed`, `unsubscribed`, `cleaned`, `pending`, `transactional`, `archived`) | no |  |

Yields `{ id: string; email_address?: string; status?: string; list_id?: string; contact_id?: string; timestamp_signup?: string; last_changed?: string; merge_fields?: unknown }`.

Paged (`offset`), read with `for await`.

### `api.members.get(…)`

`GET /lists/{list_id}/members/{subscriber_hash}` · [docs](<https://mailchimp.com/developer/marketing/api/lists/members/get-member>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `list_id` | path | `string` | yes |  |
| `subscriber_hash` | path | `string` | yes | The MD5 hash of the lowercase email address; the page also accepts the email address itself or the contact\_id. |

Returns `{ id: string; email_address?: string; status?: string; list_id?: string; contact_id?: string; timestamp_signup?: string; last_changed?: string; merge_fields?: unknown }` (or `null` on 404).

### `api.members.create(…)`

`POST /lists/{list_id}/members` · [docs](<https://mailchimp.com/developer/marketing/api/lists/members/create-member>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `list_id` | path | `string` | yes |  |
| `email_address` | body | `string` | yes |  |
| `status` | body | `string` (`subscribed`, `unsubscribed`, `cleaned`, `pending`, `transactional`) | yes | On a double opt-in audience, pending sends the confirmation email; subscribed skips it. |
| `tags` | body | `string[]` | no |  |
| `merge_fields` | body | `unknown` | no | Merge field values keyed by their merge tags. |
| `language` | body | `string` | no |  |
| `vip` | body | `boolean` | no |  |

Returns `{ id: string; email_address?: string; status?: string; list_id?: string; contact_id?: string; timestamp_signup?: string; last_changed?: string; merge_fields?: unknown }`.

### `api.members.update(…)`

`PATCH /lists/{list_id}/members/{subscriber_hash}` · [docs](<https://mailchimp.com/developer/marketing/api/lists/members/update-member>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `list_id` | path | `string` | yes |  |
| `subscriber_hash` | path | `string` | yes | The MD5 hash of the lowercase email address; the page also accepts the email address itself or the contact\_id. |
| `email_address` | body | `string` | no |  |
| `status` | body | `string` (`subscribed`, `unsubscribed`, `cleaned`, `transactional`) | no | pending, which can send the confirmation email, is not offered; no page says whether subscribed re-subscribes a person who unsubscribed. |
| `merge_fields` | body | `unknown` | no | Merge field values keyed by their merge tags. |
| `language` | body | `string` | no |  |
| `vip` | body | `boolean` | no |  |

Returns `{ id: string; email_address?: string; status?: string; list_id?: string; contact_id?: string; timestamp_signup?: string; last_changed?: string; merge_fields?: unknown }`.

### `api.campaigns.list(…)`

`GET /campaigns` · [docs](<https://mailchimp.com/developer/marketing/api/campaigns/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `count` | query | `integer` | no | 10 by default, at most 1000. |
| `list_id` | query | `string` | no |  |
| `status` | query | `string` (`save`, `paused`, `schedule`, `sending`, `sent`) | no |  |

Yields `{ id: string; type?: string; status?: string; create_time?: string; send_time?: string; archive_url?: string; settings?: { subject_line?: string; title?: string }; recipients?: { list_id?: string } }`.

Paged (`offset`), read with `for await`.

### `api.campaigns.get(…)`

`GET /campaigns/{campaign_id}` · [docs](<https://mailchimp.com/developer/marketing/api/campaigns/get>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `campaign_id` | path | `string` | yes |

Returns `{ id: string; type?: string; status?: string; create_time?: string; send_time?: string; archive_url?: string; settings?: { subject_line?: string; title?: string }; recipients?: { list_id?: string } }` (or `null` on 404).

### `api.campaigns.create(…)`

`POST /campaigns` · [docs](<https://mailchimp.com/developer/marketing/api/campaigns/create>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `type` | body | `string` (`regular`, `plaintext`) | yes | An RSS campaign, which sends on its feed's schedule, is not offered. |
| `recipients` | body | `{ list_id: string }` | no |  |
| `settings` | body | `{ subject_line?: string; title?: string; from_name?: string; reply_to?: string; preview_text?: string }` | no |  |

Returns `{ id: string; type?: string; status?: string; create_time?: string; send_time?: string; archive_url?: string; settings?: { subject_line?: string; title?: string }; recipients?: { list_id?: string } }`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}` (hex) in `x-mailchimp-signature`, any `v1` piece.
Timestamp in `t` piece (checked for age).

Webhook endpoint: `<baseUrl>/webhooks/mailchimp`.
