# Close

Generated from [`src/catalogue/close.ts`](../../src/catalogue/close.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `close`, imported from `0-integrations/catalogue/close`
- Categories: crm
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.close.com/api/overview/oauth-authentication
- Base URL: `https://api.close.com/api/v1`

## Sign-in

### OAuth 2

The person consents at `https://app.close.com/oauth2/authorize/`; the code is exchanged at `https://api.close.com/oauth2/token/`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Close organization: under Settings, then Developer, then API Keys, with the access level "Read, write, and delete". An app for other people connects with the OAuth 2 sign-in. |

- Scopes asked: `all.full_access`.
- Refresh: a grant with a refresh token is refreshed at `https://api.close.com/oauth2/token/`.
- Revoke: RFC 7009 at `https://api.close.com/oauth2/revoke/`, the refresh token.

```ts
import { close } from '0-integrations/catalogue/close';

// In integrations({ ... }):
entries: [close],
oauth: { close: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/close; the person starts with a form posted to https://app.example.com/api/integrations/connect/close.
const api = await app.open(close, connectionId, owner);
const answer = await api?.contacts.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Close organization: under Settings, then Developer, then API Keys, with the access level "Read, write, and delete". An app for other people connects with the OAuth 2 sign-in. |

```ts
import { close } from '0-integrations/catalogue/close';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(close, 'key')],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/close.
const api = await app.open(close, connectionId, owner);
const answer = await api?.contacts.list();
```

## Operations

A key ending in `?` may be missing or null.

### `contacts.list`

`GET /contact/` · [docs](https://developer.close.com/api/resources/contacts/list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `lead_id` | query | a string | no | Only this lead's contacts; required without the "View All Leads" permission. |
| `_limit` | query | an integer | no | Results per page: 100 by default; the maximum varies by resource. |

Returns an object with `data` (a list, each an object with `id` (a string), `display_name` (a string), `name?` (a string), `title?` (a string), `lead_id?` (a string), `emails?` (a list, each an object with `email` (a string), `type?` (a string)), `date_created` (a string), `date_updated` (a string)).

Paged (`offset`): a walk reads the records at `data`.

### `contacts.get`

`GET /contact/{id}/` · [docs](https://developer.close.com/api/resources/contacts/get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `display_name` (a string), `name?` (a string), `title?` (a string), `lead_id?` (a string), `emails?` (a list, each an object with `email` (a string), `type?` (a string)), `date_created` (a string), `date_updated` (a string), or null when it is not found.

### `contacts.create`

`POST /contact/` · [docs](https://developer.close.com/api/resources/contacts/create)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | a string | no |  |
| `title` | body | a string | no |  |
| `emails` | body | a list, each an object with `email` (a string), `type?` (a string) | no |  |
| `lead_id` | body | a string | no | Without it, a new lead is created for the contact. |

Returns an object with `id` (a string), `display_name` (a string), `name?` (a string), `title?` (a string), `lead_id?` (a string), `emails?` (a list, each an object with `email` (a string), `type?` (a string)), `date_created` (a string), `date_updated` (a string).

### `contacts.update`

`PUT /contact/{id}/` · [docs](https://developer.close.com/api/resources/contacts/update)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `name` | body | a string | no |  |
| `title` | body | a string | no |  |
| `emails` | body | a list, each an object with `email` (a string), `type?` (a string) | no |  |

Returns an object with `id` (a string), `display_name` (a string), `name?` (a string), `title?` (a string), `lead_id?` (a string), `emails?` (a list, each an object with `email` (a string), `type?` (a string)), `date_created` (a string), `date_updated` (a string).

### `contacts.search`

`POST /data/search/` · [docs](https://developer.close.com/api/resources/advanced-filtering/search)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | body | any JSON value | yes | An `and` query holding { "type": "object_type", "object_type": "contact" } and the filters. Cursors expire after 30 seconds. |
| `_fields` | body | any JSON value | no | Fields per object type, such as { "contact": ["id", "display_name", "emails"] }; else only `id`. |
| `_limit` | body | an integer | no | Results per page: 10 by default, at most 200. |

Returns an object with `data` (a list, each an object with `id` (a string), `display_name?` (a string), `name?` (a string), `title?` (a string), `lead_id?` (a string), `emails?` (a list, each an object with `email` (a string), `type?` (a string)), `date_created?` (a string), `date_updated?` (a string)).

Paged (`cursor`): a walk reads the records at `data`.

### `leads.list`

`GET /lead/` · [docs](https://developer.close.com/api/resources/leads/list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `_limit` | query | an integer | no | Results per page: 100 by default; the maximum varies by resource. |

Returns an object with `data` (a list, each an object with `id` (a string), `name?` (a string), `display_name?` (a string), `status_label?` (a string), `html_url` (a string), `url?` (a string), `date_created` (a string), `date_updated` (a string)).

Paged (`offset`): a walk reads the records at `data`.

### `opportunities.list`

`GET /opportunity/` · [docs](https://developer.close.com/api/resources/opportunities/list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `lead_id` | query | a string | no |  |
| `_limit` | query | an integer | no | Results per page: 100 by default; the maximum varies by resource. |

Returns an object with `data` (a list, each an object with `id` (a string), `lead_id` (a string), `status_id` (a string), `status_type?` (a string), `value?` (an integer), `user_id` (a string), `date_created` (a string), `date_updated` (a string)).

Paged (`offset`): a walk reads the records at `data`.

## Webhook

HMAC-SHA256 of `{timestamp}{body}`, hex, in the `close-sig-hash` header; the key is the secret's hex decoding.
The timestamp, in the `close-sig-timestamp` header, is signed, its age not compared.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/close` once `webhooks: { secrets: { close: secret } }` holds the secret.
