# Typeform

Generated from [`src/catalogue/typeform.ts`](../../src/catalogue/typeform.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://www.typeform.com/developers/get-started/applications/>
- Id: `typeform`, imported from `0-integrations/catalogue/typeform`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.typeform` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://api.typeform.com/oauth/authorize`; the code is exchanged at `https://api.typeform.com/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Responses Data Center | the person | `api.typeform.com` | `api.typeform.com`, `api.eu.typeform.com` | api.typeform.com, or api.eu.typeform.com for an account configured to store responses in the EU Data Center (Typeform Enterprise with the EU Responses Data Center enabled). On the other host the responses come back empty. An account under the new EU data center (api.typeform.eu) is not supported. |

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/typeform`.
- Scopes asked: `offline`, `accounts:read`, `forms:read`, `responses:read`.
- Refresh: a grant with a refresh token is refreshed at `https://api.typeform.com/oauth/token`.
- Revoke: none declared.

### Key

Offered in place of the first sign-in by `signInWith(typeform, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Responses Data Center | the person | `api.typeform.com` | `api.typeform.com`, `api.eu.typeform.com` | api.typeform.com, or api.eu.typeform.com for an account configured to store responses in the EU Data Center (Typeform Enterprise with the EU Responses Data Center enabled). On the other host the responses come back empty. An account under the new EU data center (api.typeform.eu) is not supported. |
| `accessToken` | Personal access token | the person, secret |  |  | From Account \> Personal tokens: Generate a new token with the accounts:read, forms:read and responses:read scopes. It is unique to you and reaches your own typeforms and their responses. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.forms.list(…)`

`GET /forms` · [docs](<https://www.typeform.com/developers/create/reference/retrieve-forms/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_size` | query | a number | no | 10 by default, at most 200. |
| `workspace_id` | query | a string | no | Only the forms of this workspace. |

Yields each record: an object with `id` (a string), `title?` (a string), `_links?` (an object with `display?` (a string), `responses?` (a string)), `settings?` (an object with `is_public?` (a boolean)), `created_at?` (a string), `last_updated_at?` (a string).

Paged (`page`), read with `for await`.

### `api.forms.get(…)`

`GET /forms/{form_id}` · [docs](<https://www.typeform.com/developers/create/reference/retrieve-form/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `form_id` | path | a string | yes | The form's id, in its URL: u6nXL7 in https://mysite.typeform.com/to/u6nXL7. |

Returns an object with `id` (a string), `title?` (a string), `_links?` (an object with `display?` (a string), `responses?` (a string)), `settings?` (an object with `is_public?` (a boolean)), or `null` when it is not found.

### `api.responses.list(…)`

`GET /forms/{form_id}/responses` · [docs](<https://www.typeform.com/developers/responses/reference/retrieve-responses/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `form_id` | path | a string | yes | The form's id, in its URL: u6nXL7 in https://mysite.typeform.com/to/u6nXL7. |
| `page_size` | query | an integer | no | 25 by default, at most 1000. |
| `since` | query | a string | no | Submitted at or after: epoch seconds, or ISO 8601 in UTC (2020-03-20T14:00:59). |
| `until` | query | a string | no | Submitted at or before: epoch seconds, or ISO 8601 in UTC. |
| `after` | query | a string | no | Only responses submitted after this response's token (a cursor, exclusive). |

Yields each record: an object with `response_id` (a string), `token?` (a string), `landed_at?` (a string), `submitted_at?` (a string), `answers?` (any JSON value), `hidden?` (any JSON value), `calculated?` (an object with `score?` (a number)).

Paged (`last`), read with `for await`.

## Webhook

HMAC-SHA256 of the raw body, base64, in the `typeform-signature` header after `sha256=`.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/typeform`.
