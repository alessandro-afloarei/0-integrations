# Typeform

Generated from [`src/catalogue/typeform.ts`](../../src/catalogue/typeform.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://www.typeform.com/developers/get-started/applications/>
- Import: `import { typeform } from '0-integrations/catalogue/typeform'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.typeform` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://api.typeform.com/oauth/authorize`; the code is exchanged at `https://api.typeform.com/oauth/token`; the access token is sent as a Bearer token in `authorization`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Responses Data Center | the user | `api.typeform.com` | `api.typeform.com`, `api.eu.typeform.com` | api.typeform.com, or api.eu.typeform.com for an account configured to store responses in the EU Data Center (Typeform Enterprise with the EU Responses Data Center enabled). On the other host the responses come back empty. An account under the new EU data center (api.typeform.eu) is not supported. |

- Redirect URI: `<baseUrl>/callback/typeform`.
- Scopes: `offline`, `accounts:read`, `forms:read`, `responses:read`.
- Refresh: `https://api.typeform.com/oauth/token`.
- Revoke: none declared.

### Key

Use `signInWith(typeform, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Responses Data Center | the user | `api.typeform.com` | `api.typeform.com`, `api.eu.typeform.com` | api.typeform.com, or api.eu.typeform.com for an account configured to store responses in the EU Data Center (Typeform Enterprise with the EU Responses Data Center enabled). On the other host the responses come back empty. An account under the new EU data center (api.typeform.eu) is not supported. |
| `accessToken` | Personal access token | the user, secret |  |  | From Account \> Personal tokens: Generate a new token with the accounts:read, forms:read and responses:read scopes. It is unique to you and reaches your own typeforms and their responses. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.forms.list(…)`

`GET /forms` · [docs](<https://www.typeform.com/developers/create/reference/retrieve-forms/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_size` | query | `number` | no | 10 by default, at most 200. |
| `workspace_id` | query | `string` | no | Only the forms of this workspace. |

Yields `{ id: string; title?: string; _links?: { display?: string; responses?: string }; settings?: { is_public?: boolean }; created_at?: string; last_updated_at?: string }`.

Paged (`page`), read with `for await`.

### `api.forms.get(…)`

`GET /forms/{form_id}` · [docs](<https://www.typeform.com/developers/create/reference/retrieve-form/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `form_id` | path | `string` | yes | The form's id, in its URL: u6nXL7 in https://mysite.typeform.com/to/u6nXL7. |

Returns `{ id: string; title?: string; _links?: { display?: string; responses?: string }; settings?: { is_public?: boolean } }` (or `null` on 404).

### `api.responses.list(…)`

`GET /forms/{form_id}/responses` · [docs](<https://www.typeform.com/developers/responses/reference/retrieve-responses/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `form_id` | path | `string` | yes | The form's id, in its URL: u6nXL7 in https://mysite.typeform.com/to/u6nXL7. |
| `page_size` | query | `integer` | no | 25 by default, at most 1000. |
| `since` | query | `string` | no | Submitted at or after: epoch seconds, or ISO 8601 in UTC (2020-03-20T14:00:59). |
| `until` | query | `string` | no | Submitted at or before: epoch seconds, or ISO 8601 in UTC. |
| `after` | query | `string` | no | Only responses submitted after this response's token (a cursor, exclusive). |

Yields `{ response_id: string; token?: string; landed_at?: string; submitted_at?: string; answers?: unknown; hidden?: unknown; calculated?: { score?: number } }`.

Paged (`last`), read with `for await`.

## Webhook

HMAC-SHA256 of the raw body (base64) in `typeform-signature` after `sha256=`.

Webhook endpoint: `<baseUrl>/webhooks/typeform`.
