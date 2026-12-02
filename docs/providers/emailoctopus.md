# EmailOctopus

Generated from [`src/catalogue/emailoctopus.ts`](../../src/catalogue/emailoctopus.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `emailoctopus`, imported from `0-integrations/catalogue/emailoctopus`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://emailoctopus.com/api-documentation/v2
- Base URL: `https://api.emailoctopus.com`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | Generate it in your account settings, API keys. A key made before API v2 (labelled legacy) must be replaced. |

```ts
import { emailoctopus } from '0-integrations/catalogue/emailoctopus';

// In integrations({ ... }):
entries: [emailoctopus],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/emailoctopus.
const api = await app.open(emailoctopus, connectionId, owner);
const answer = await api?.lists.list();
```

## Operations

A key ending in `?` may be missing or null.

### `lists.list`

`GET /lists` · [docs](https://emailoctopus.com/api-documentation/v2#tag/List/operation/api_lists_get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | At most 100 results per page. |

Returns an object with `data` (a list, each an object with `id` (a string), `name` (a string), `double_opt_in?` (a boolean), `created_at?` (a string), `last_updated_at?` (a string)).

Paged (`cursor`): a walk reads the records at `data`.

### `contacts.list`

`GET /lists/{list_id}/contacts` · [docs](https://emailoctopus.com/api-documentation/v2#tag/Contact/operation/api_lists_list_idcontacts_get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `list_id` | path | a string | yes |  |
| `status` | query | a string, one of `subscribed`, `unsubscribed`, `pending` | no |  |
| `tag` | query | a string | no |  |
| `limit` | query | an integer | no | At most 100 results per page. |

Returns an object with `data` (a list, each an object with `id` (a string), `email_address` (a string), `status?` (a string), `tags?` (a list, each a string), `fields?` (any JSON value), `created_at?` (a string), `last_updated_at?` (a string)).

Paged (`cursor`): a walk reads the records at `data`.

### `contacts.get`

`GET /lists/{list_id}/contacts/{contact_id}` · [docs](https://emailoctopus.com/api-documentation/v2#tag/Contact/operation/api_lists_list_idcontacts_contact_id_get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `list_id` | path | a string | yes |  |
| `contact_id` | path | a string | yes | The contact's id, or the MD5 hash of the lowercase email address. |

Returns an object with `id` (a string), `email_address` (a string), `status?` (a string), `tags?` (a list, each a string), `fields?` (any JSON value), `created_at?` (a string), `last_updated_at?` (a string), or null when it is not found.

### `contacts.create`

`POST /lists/{list_id}/contacts` · [docs](https://emailoctopus.com/api-documentation/v2#tag/Contact/operation/api_lists_list_idcontacts_post)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `list_id` | path | a string | yes |  |
| `email_address` | body | a string | yes |  |
| `fields` | body | any JSON value | no | Field values keyed by each field's tag. |
| `tags` | body | a list, each a string | no |  |
| `status` | body | a string, one of `pending`, `subscribed`, `unsubscribed` | no | No page says whether a status skips the double opt-in email, or whether subscribed re-subscribes a person who unsubscribed. |

Returns an object with `id` (a string), `email_address` (a string), `status?` (a string), `tags?` (a list, each a string), `fields?` (any JSON value), `created_at?` (a string), `last_updated_at?` (a string).

### `contacts.update`

`PUT /lists/{list_id}/contacts/{contact_id}` · [docs](https://emailoctopus.com/api-documentation/v2#tag/Contact/operation/api_lists_list_idcontacts_contact_id_put)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `list_id` | path | a string | yes |  |
| `contact_id` | path | a string | yes | The contact's id, or the MD5 hash of the lowercase email address. |
| `email_address` | body | a string | no |  |
| `fields` | body | any JSON value | no | Field values keyed by each field's tag. |
| `tags` | body | any JSON value | no | Tag names as keys: true adds the tag, false removes it. |
| `status` | body | a string, one of `pending`, `subscribed`, `unsubscribed` | no | No page says whether a status skips the double opt-in email, or whether subscribed re-subscribes a person who unsubscribed. |

Returns an object with `id` (a string), `email_address` (a string), `status?` (a string), `tags?` (a list, each a string), `fields?` (any JSON value), `created_at?` (a string), `last_updated_at?` (a string).

### `campaigns.list`

`GET /campaigns` · [docs](https://emailoctopus.com/api-documentation/v2#tag/Campaign/operation/api_campaigns_get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | At most 100 results per page. |

Returns an object with `data` (a list, each an object with `id` (a string), `status?` (a string), `name?` (a string), `subject?` (a string), `to?` (a list, each a string), `from?` (an object with `name?` (a string), `email_address?` (a string)), `created_at?` (a string), `sent_at?` (a string)).

Paged (`cursor`): a walk reads the records at `data`.

### `campaigns.get`

`GET /campaigns/{campaign_id}` · [docs](https://emailoctopus.com/api-documentation/v2#tag/Campaign/operation/api_campaigns_campaign_id_get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `campaign_id` | path | a string | yes |  |

Returns an object with `id` (a string), `status?` (a string), `name?` (a string), `subject?` (a string), `to?` (a list, each a string), `from?` (an object with `name?` (a string), `email_address?` (a string)), `created_at?` (a string), `sent_at?` (a string), or null when it is not found.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `emailoctopus-signature` header after `sha256=`.
Each delivery is deduped on `id`, each event of the body on its own.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/emailoctopus` once `webhooks: { secrets: { emailoctopus: secret } }` holds the secret.
