# Brevo

Generated from [`src/catalogue/brevo.ts`](../../src/catalogue/brevo.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.brevo.com/docs/apps-public-apps>
- Import: `import { brevo } from '0-integrations/catalogue/brevo'`
- Categories: mail
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.brevo.com/v3`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.brevo` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://oauth.brevo.com/realms/partner/oauth/authorize`; the code is exchanged at `https://oauth.brevo.com/realms/partner/oauth/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/brevo`.
- Scopes: `account:read`, `transactional.email:read`, `transactional.email:write`.
- Optional scope sets (`withScopes`): `marketing` (`contacts:read`, `campaigns.email:read`).
- Refresh: `https://oauth.brevo.com/realms/partner/oauth/token`.
- Revoke: RFC 7009 at `https://oauth.brevo.com/realms/partner/oauth/revoke`, sending refresh token, else access token.

### Key

Use `signInWith(brevo, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call in the `api-key` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | For your own Brevo account (an app for other Brevo accounts connects with the OAuth 2 sign-in): an API key from SMTP \& API settings, then API keys (shown once). Every send uses the plan's email credits. |

### Token

Use `signInWith(brevo, 'token')` in `entries` to select this sign-in.

Credentials are posted to `https://api.brevo.com/realms/partner/oauth/token` for a short-lived token, sent as a Bearer token in `authorization` and renewed on expiry or 401; nothing is revoked.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `clientId` | Client ID | the user | For your own Brevo account: the client ID of a machine-to-machine app (private, never public) granted account:read, transactional.email:read and transactional.email:write. |
| `clientSecret` | Client secret | the user, secret | The same app's client secret. Every send uses the plan's email credits. |

- Scopes: `account:read`, `transactional.email:read`, `transactional.email:write`.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.emails.list(…)`

`GET /smtp/emails` · [docs](<https://developers.brevo.com/reference/get-transac-emails-list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | `string` | no | The recipient. |
| `templateId` | query | `integer` | no |  |
| `messageId` | query | `string` | no |  |
| `startDate` | query | `string` | no | YYYY-MM-DD; needs `endDate`, at most a month apart (else the last 30 days). |
| `endDate` | query | `string` | no | YYYY-MM-DD; needs `startDate`. |
| `limit` | query | `integer` | no | 500 by default. |

Require at least one set: `email`; or `templateId`; or `messageId`.

Yields `{ uuid?: string; messageId?: string; email?: string; subject?: string; date?: string; from?: string; templateId?: integer }`.

Paged (`offset`), read with `for await`.

### `api.emails.get(…)`

`GET /smtp/emails/{uuid}` · [docs](<https://developers.brevo.com/reference/get-transac-email-content>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `uuid` | path | `string` | yes |

Returns `{ date: string; email: string; events: { name: string; time: string }[]; subject: string; attachmentCount?: integer; body?: string; templateId?: integer }` (or `null` on 404).

### `api.domains.list(…)`

`GET /senders/domains` · [docs](<https://developers.brevo.com/reference/get-domains>)

Returns `{ domains: { id: string; domain_name?: string; authenticated?: boolean; verified?: boolean; provider?: string }[]; count?: integer; current_page?: integer; total_pages?: integer }`.

### `api.emails.create(…)`

`POST /smtp/email` · [docs](<https://developers.brevo.com/reference/send-transac-email>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sender` | body | `{ email: string; name?: string }` | yes | The sender's address, and its name. |
| `to` | body | `{ email: string; name?: string }[]` | yes |  |
| `subject` | body | `string` | yes |  |
| `htmlContent` | body | `string` | no | The HTML body, inline (no template): this or `textContent`, one of them. |
| `textContent` | body | `string` | no | The plain-text body, inline: this or `htmlContent`, one of them. |

Require at least one set: `htmlContent`; or `textContent`.

Returns `{ messageId?: string }`.

## Webhook

Header `client-secret` matches the shared secret.

Webhook endpoint: `<baseUrl>/webhooks/brevo`.
