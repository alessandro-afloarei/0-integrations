# Typeform

Generated from [`src/catalogue/typeform.ts`](../../src/catalogue/typeform.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `typeform`, imported from `0-integrations/catalogue/typeform`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://www.typeform.com/developers/get-started/applications/
- Base URL: `https://{apiHost}`

## Sign-in

### OAuth 2

The person consents at `https://api.typeform.com/oauth/authorize`; the code is exchanged at `https://api.typeform.com/oauth/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Responses Data Center | the person | `api.typeform.com` | `api.typeform.com`, `api.eu.typeform.com` | api.typeform.com, or api.eu.typeform.com for an account configured to store responses in the EU Data Center (Typeform Enterprise with the EU Responses Data Center enabled). On the other host the responses come back empty. An account under the new EU data center (api.typeform.eu) is not supported. |
| `accessToken` | Personal access token | the person, secret |  |  | From Account > Personal tokens: Generate a new token with the accounts:read, forms:read and responses:read scopes. It is unique to you and reaches your own typeforms and their responses. |

- Scopes asked: `offline`, `accounts:read`, `forms:read`, `responses:read`.
- Refresh: a grant with a refresh token is refreshed at `https://api.typeform.com/oauth/token`.
- Revoke: none declared.

```ts
import { typeform } from '0-integrations/catalogue/typeform';

// In integrations({ ... }):
entries: [typeform],
oauth: { typeform: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/typeform; the person starts with a form posted to https://app.example.com/api/integrations/connect/typeform.
const api = await app.open(typeform, connectionId, owner);
const answer = await api?.forms.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Responses Data Center | the person | `api.typeform.com` | `api.typeform.com`, `api.eu.typeform.com` | api.typeform.com, or api.eu.typeform.com for an account configured to store responses in the EU Data Center (Typeform Enterprise with the EU Responses Data Center enabled). On the other host the responses come back empty. An account under the new EU data center (api.typeform.eu) is not supported. |
| `accessToken` | Personal access token | the person, secret |  |  | From Account > Personal tokens: Generate a new token with the accounts:read, forms:read and responses:read scopes. It is unique to you and reaches your own typeforms and their responses. |

```ts
import { typeform } from '0-integrations/catalogue/typeform';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(typeform, 'key')],

// The person's form posts { secret: { accessToken }, values: { apiHost } } to https://app.example.com/api/integrations/connect/typeform.
const api = await app.open(typeform, connectionId, owner);
const answer = await api?.forms.list();
```

## Operations

A key ending in `?` may be missing or null.

### `forms.list`

`GET /forms` · [docs](https://www.typeform.com/developers/create/reference/retrieve-forms/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_size` | query | a number | no | 10 by default, at most 200. |
| `workspace_id` | query | a string | no | Only the forms of this workspace. |

Returns an object with `items` (a list, each an object with `id` (a string), `title?` (a string), `_links?` (an object with `display?` (a string), `responses?` (a string)), `settings?` (an object with `is_public?` (a boolean)), `created_at?` (a string), `last_updated_at?` (a string)).

Paged (`page`): a walk reads the records at `items`.

### `forms.get`

`GET /forms/{form_id}` · [docs](https://www.typeform.com/developers/create/reference/retrieve-form/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `form_id` | path | a string | yes | The form's id, in its URL: u6nXL7 in https://mysite.typeform.com/to/u6nXL7. |

Returns an object with `id` (a string), `title?` (a string), `_links?` (an object with `display?` (a string), `responses?` (a string)), `settings?` (an object with `is_public?` (a boolean)), or null when it is not found.

### `responses.list`

`GET /forms/{form_id}/responses` · [docs](https://www.typeform.com/developers/responses/reference/retrieve-responses/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `form_id` | path | a string | yes | The form's id, in its URL: u6nXL7 in https://mysite.typeform.com/to/u6nXL7. |
| `page_size` | query | an integer | no | 25 by default, at most 1000. |
| `since` | query | a string | no | Submitted at or after: epoch seconds, or ISO 8601 in UTC (2020-03-20T14:00:59). |
| `until` | query | a string | no | Submitted at or before: epoch seconds, or ISO 8601 in UTC. |
| `after` | query | a string | no | Only responses submitted after this response's token (a cursor, exclusive). |

Returns an object with `items` (a list, each an object with `response_id` (a string), `token?` (a string), `landed_at?` (a string), `submitted_at?` (a string), `answers?` (any JSON value), `hidden?` (any JSON value), `calculated?` (an object with `score?` (a number))).

Paged (`last`): a walk reads the records at `items`.

## Webhook

HMAC-SHA256 of the raw body, base64, in the `typeform-signature` header after `sha256=`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/typeform` once `webhooks: { secrets: { typeform: secret } }` holds the secret.
