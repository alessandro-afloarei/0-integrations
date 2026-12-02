# Mailchimp

Generated from [`src/catalogue/mailchimp.ts`](../../src/catalogue/mailchimp.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `mailchimp`, imported from `0-integrations/catalogue/mailchimp`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://mailchimp.com/developer/marketing/api-concepts/authentication/
- Base URL: `https://api.mailchimp.com/3.0`

## Sign-in

### OAuth 2

The person consents at `https://login.mailchimp.com/oauth2/authorize`; the code is exchanged at `https://login.mailchimp.com/oauth2/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Mailchimp account: Mailchimp strongly discourages asking people to paste their API key, and an app for someone else's account connects with the OAuth 2 sign-in. A key has full access to the account that created it. Make it as an admin user: the user's role and the account's plan bound what it can do. |

- Scopes asked: —.
- Refresh: a grant with a refresh token is refreshed at `https://login.mailchimp.com/oauth2/token`.
- Revoke: none declared.

```ts
import { mailchimp } from '0-integrations/catalogue/mailchimp';

// In integrations({ ... }):
entries: [mailchimp],
oauth: { mailchimp: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/mailchimp; the person starts with a form posted to https://app.example.com/api/integrations/connect/mailchimp.
const api = await app.open(mailchimp, connectionId, owner);
const answer = await api?.lists.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Mailchimp account: Mailchimp strongly discourages asking people to paste their API key, and an app for someone else's account connects with the OAuth 2 sign-in. A key has full access to the account that created it. Make it as an admin user: the user's role and the account's plan bound what it can do. |

```ts
import { mailchimp } from '0-integrations/catalogue/mailchimp';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(mailchimp, 'key')],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/mailchimp.
const api = await app.open(mailchimp, connectionId, owner);
const answer = await api?.lists.list();
```

## Operations

A key ending in `?` may be missing or null.

### `lists.list`

`GET /lists` · [docs](https://mailchimp.com/developer/marketing/api/lists/list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `count` | query | an integer | no | 10 by default, at most 1000. |

Returns an object with `lists` (a list, each an object with `id` (a string), `name?` (a string), `date_created?` (a string), `double_optin?` (a boolean), `has_welcome?` (a boolean), `subscribe_url_short?` (a string)).

Paged (`offset`): a walk reads the records at `lists`.

### `members.list`

`GET /lists/{list_id}/members` · [docs](https://mailchimp.com/developer/marketing/api/lists/members/list-members)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `list_id` | path | a string | yes |  |
| `count` | query | an integer | no | 10 by default, at most 1000. |
| `status` | query | a string, one of `subscribed`, `unsubscribed`, `cleaned`, `pending`, `transactional`, `archived` | no |  |

Returns an object with `members?` (a list, each an object with `id` (a string), `email_address?` (a string), `status?` (a string), `list_id?` (a string), `contact_id?` (a string), `timestamp_signup?` (a string), `last_changed?` (a string), `merge_fields?` (any JSON value)), `total_items?` (an integer).

Paged (`offset`): a walk reads the records at `members`.

### `members.get`

`GET /lists/{list_id}/members/{subscriber_hash}` · [docs](https://mailchimp.com/developer/marketing/api/lists/members/get-member)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `list_id` | path | a string | yes |  |
| `subscriber_hash` | path | a string | yes | The MD5 hash of the lowercase email address; the page also accepts the email address itself or the contact_id. |

Returns an object with `id` (a string), `email_address?` (a string), `status?` (a string), `list_id?` (a string), `contact_id?` (a string), `timestamp_signup?` (a string), `last_changed?` (a string), `merge_fields?` (any JSON value), or null when it is not found.

### `members.create`

`POST /lists/{list_id}/members` · [docs](https://mailchimp.com/developer/marketing/api/lists/members/create-member)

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

### `members.update`

`PATCH /lists/{list_id}/members/{subscriber_hash}` · [docs](https://mailchimp.com/developer/marketing/api/lists/members/update-member)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `list_id` | path | a string | yes |  |
| `subscriber_hash` | path | a string | yes | The MD5 hash of the lowercase email address; the page also accepts the email address itself or the contact_id. |
| `email_address` | body | a string | no |  |
| `status` | body | a string, one of `subscribed`, `unsubscribed`, `cleaned`, `transactional` | no | pending, which can send the confirmation email, is not offered; no page says whether subscribed re-subscribes a person who unsubscribed. |
| `merge_fields` | body | any JSON value | no | Merge field values keyed by their merge tags. |
| `language` | body | a string | no |  |
| `vip` | body | a boolean | no |  |

Returns an object with `id` (a string), `email_address?` (a string), `status?` (a string), `list_id?` (a string), `contact_id?` (a string), `timestamp_signup?` (a string), `last_changed?` (a string), `merge_fields?` (any JSON value).

### `campaigns.list`

`GET /campaigns` · [docs](https://mailchimp.com/developer/marketing/api/campaigns/list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `count` | query | an integer | no | 10 by default, at most 1000. |
| `list_id` | query | a string | no |  |
| `status` | query | a string, one of `save`, `paused`, `schedule`, `sending`, `sent` | no |  |

Returns an object with `campaigns?` (a list, each an object with `id` (a string), `type?` (a string), `status?` (a string), `create_time?` (a string), `send_time?` (a string), `archive_url?` (a string), `settings?` (an object with `subject_line?` (a string), `title?` (a string)), `recipients?` (an object with `list_id?` (a string))), `total_items?` (an integer).

Paged (`offset`): a walk reads the records at `campaigns`.

### `campaigns.get`

`GET /campaigns/{campaign_id}` · [docs](https://mailchimp.com/developer/marketing/api/campaigns/get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `campaign_id` | path | a string | yes |  |

Returns an object with `id` (a string), `type?` (a string), `status?` (a string), `create_time?` (a string), `send_time?` (a string), `archive_url?` (a string), `settings?` (an object with `subject_line?` (a string), `title?` (a string)), `recipients?` (an object with `list_id?` (a string)), or null when it is not found.

### `campaigns.create`

`POST /campaigns` · [docs](https://mailchimp.com/developer/marketing/api/campaigns/create)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `type` | body | a string, one of `regular`, `plaintext` | yes | An RSS campaign, which sends on its feed's schedule, is not offered. |
| `recipients` | body | an object with `list_id` (a string) | no |  |
| `settings` | body | an object with `subject_line?` (a string), `title?` (a string), `from_name?` (a string), `reply_to?` (a string), `preview_text?` (a string) | no |  |

Returns an object with `id` (a string), `type?` (a string), `status?` (a string), `create_time?` (a string), `send_time?` (a string), `archive_url?` (a string), `settings?` (an object with `subject_line?` (a string), `title?` (a string)), `recipients?` (an object with `list_id?` (a string)).

## Webhook

HMAC-SHA256 of `{timestamp}.{body}`, hex, in the `x-mailchimp-signature` header, any of its `v1` pieces.
The timestamp, in the `t` piece, is checked for age.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/mailchimp` once `webhooks: { secrets: { mailchimp: secret } }` holds the secret.
