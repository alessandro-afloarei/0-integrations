# Mailchimp

Generated from [`src/catalogue/mailchimp.ts`](../../src/catalogue/mailchimp.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://mailchimp.com/developer/marketing/api-concepts/authentication/>
- Id: `mailchimp`, imported from `0-integrations/catalogue/mailchimp`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.mailchimp.com/3.0`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.mailchimp` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://login.mailchimp.com/oauth2/authorize`; the code is exchanged at `https://login.mailchimp.com/oauth2/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/mailchimp`.
- Scopes asked: none.
- Refresh: a grant with a refresh token is refreshed at `https://login.mailchimp.com/oauth2/token`.
- Revoke: none declared.

### Key

Offered in place of the first sign-in by `signInWith(mailchimp, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Mailchimp account: Mailchimp strongly discourages asking people to paste their API key, and an app for someone else's account connects with the OAuth 2 sign-in. A key has full access to the account that created it. Make it as an admin user: the user's role and the account's plan bound what it can do. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.lists.list(…)`

`GET /lists` · [docs](<https://mailchimp.com/developer/marketing/api/lists/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `count` | query | an integer | no | 10 by default, at most 1000. |

Yields each record: an object with `id` (a string), `name?` (a string), `date_created?` (a string), `double_optin?` (a boolean), `has_welcome?` (a boolean), `subscribe_url_short?` (a string).

Paged (`offset`), read with `for await`.

### `api.members.list(…)`

`GET /lists/{list_id}/members` · [docs](<https://mailchimp.com/developer/marketing/api/lists/members/list-members>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `list_id` | path | a string | yes |  |
| `count` | query | an integer | no | 10 by default, at most 1000. |
| `status` | query | a string, one of `subscribed`, `unsubscribed`, `cleaned`, `pending`, `transactional`, `archived` | no |  |

Yields each record: an object with `id` (a string), `email_address?` (a string), `status?` (a string), `list_id?` (a string), `contact_id?` (a string), `timestamp_signup?` (a string), `last_changed?` (a string), `merge_fields?` (any JSON value).

Paged (`offset`), read with `for await`.

### `api.members.get(…)`

`GET /lists/{list_id}/members/{subscriber_hash}` · [docs](<https://mailchimp.com/developer/marketing/api/lists/members/get-member>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `list_id` | path | a string | yes |  |
| `subscriber_hash` | path | a string | yes | The MD5 hash of the lowercase email address; the page also accepts the email address itself or the contact\_id. |

Returns an object with `id` (a string), `email_address?` (a string), `status?` (a string), `list_id?` (a string), `contact_id?` (a string), `timestamp_signup?` (a string), `last_changed?` (a string), `merge_fields?` (any JSON value), or `null` when it is not found.

### `api.members.create(…)`

`POST /lists/{list_id}/members` · [docs](<https://mailchimp.com/developer/marketing/api/lists/members/create-member>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `list_id` | path | a string | yes |  |
| `email_address` | body | a string | yes |  |
| `status` | body | a string, one of `subscribed`, `unsubscribed`, `cleaned`, `pending`, `transactional` | yes | On a double opt-in audience, pending sends the confirmation email; subscribed skips it. |
| `tags` | body | a list, each a string | no |  |
| `merge_fields` | body | any JSON value | no | Merge field values keyed by their merge tags. |
| `language` | body | a string | no |  |
| `vip` | body | a boolean | no |  |

Returns an object with `id` (a string), `email_address?` (a string), `status?` (a string), `list_id?` (a string), `contact_id?` (a string), `timestamp_signup?` (a string), `last_changed?` (a string), `merge_fields?` (any JSON value).

### `api.members.update(…)`

`PATCH /lists/{list_id}/members/{subscriber_hash}` · [docs](<https://mailchimp.com/developer/marketing/api/lists/members/update-member>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `list_id` | path | a string | yes |  |
| `subscriber_hash` | path | a string | yes | The MD5 hash of the lowercase email address; the page also accepts the email address itself or the contact\_id. |
| `email_address` | body | a string | no |  |
| `status` | body | a string, one of `subscribed`, `unsubscribed`, `cleaned`, `transactional` | no | pending, which can send the confirmation email, is not offered; no page says whether subscribed re-subscribes a person who unsubscribed. |
| `merge_fields` | body | any JSON value | no | Merge field values keyed by their merge tags. |
| `language` | body | a string | no |  |
| `vip` | body | a boolean | no |  |

Returns an object with `id` (a string), `email_address?` (a string), `status?` (a string), `list_id?` (a string), `contact_id?` (a string), `timestamp_signup?` (a string), `last_changed?` (a string), `merge_fields?` (any JSON value).

### `api.campaigns.list(…)`

`GET /campaigns` · [docs](<https://mailchimp.com/developer/marketing/api/campaigns/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `count` | query | an integer | no | 10 by default, at most 1000. |
| `list_id` | query | a string | no |  |
| `status` | query | a string, one of `save`, `paused`, `schedule`, `sending`, `sent` | no |  |

Yields each record: an object with `id` (a string), `type?` (a string), `status?` (a string), `create_time?` (a string), `send_time?` (a string), `archive_url?` (a string), `settings?` (an object with `subject_line?` (a string), `title?` (a string)), `recipients?` (an object with `list_id?` (a string)).

Paged (`offset`), read with `for await`.

### `api.campaigns.get(…)`

`GET /campaigns/{campaign_id}` · [docs](<https://mailchimp.com/developer/marketing/api/campaigns/get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `campaign_id` | path | a string | yes |  |

Returns an object with `id` (a string), `type?` (a string), `status?` (a string), `create_time?` (a string), `send_time?` (a string), `archive_url?` (a string), `settings?` (an object with `subject_line?` (a string), `title?` (a string)), `recipients?` (an object with `list_id?` (a string)), or `null` when it is not found.

### `api.campaigns.create(…)`

`POST /campaigns` · [docs](<https://mailchimp.com/developer/marketing/api/campaigns/create>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `type` | body | a string, one of `regular`, `plaintext` | yes | An RSS campaign, which sends on its feed's schedule, is not offered. |
| `recipients` | body | an object with `list_id` (a string) | no |  |
| `settings` | body | an object with `subject_line?` (a string), `title?` (a string), `from_name?` (a string), `reply_to?` (a string), `preview_text?` (a string) | no |  |

Returns an object with `id` (a string), `type?` (a string), `status?` (a string), `create_time?` (a string), `send_time?` (a string), `archive_url?` (a string), `settings?` (an object with `subject_line?` (a string), `title?` (a string)), `recipients?` (an object with `list_id?` (a string)).

## Webhook

HMAC-SHA256 of `{timestamp}.{body}`, hex, in the `x-mailchimp-signature` header, any of its `v1` pieces.
The timestamp, in the `t` piece, is checked for age.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/mailchimp`.
