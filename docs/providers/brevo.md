# Brevo

Generated from [`src/catalogue/brevo.ts`](../../src/catalogue/brevo.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.brevo.com/docs/apps-public-apps>
- Id: `brevo`, imported from `0-integrations/catalogue/brevo`
- Categories: mail
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.brevo.com/v3`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.brevo` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://oauth.brevo.com/realms/partner/oauth/authorize`; the code is exchanged at `https://oauth.brevo.com/realms/partner/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/brevo`.
- Scopes asked: `account:read`, `transactional.email:read`, `transactional.email:write`.
- Optional scope sets (`withScopes`): `marketing` (`contacts:read`, `campaigns.email:read`).
- Refresh: a grant with a refresh token is refreshed at `https://oauth.brevo.com/realms/partner/oauth/token`.
- Revoke: RFC 7009 at `https://oauth.brevo.com/realms/partner/oauth/revoke`, sending the refresh token, else the access token.

### Key

Offered in place of the first sign-in by `signInWith(brevo, 'key')` in `entries`.

The person enters a key, sent on every call in the `api-key` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Brevo account (an app for other Brevo accounts connects with the OAuth 2 sign-in): an API key from SMTP \& API settings, then API keys (shown once). Every send uses the plan's email credits. |

### Token

Offered in place of the first sign-in by `signInWith(brevo, 'token')` in `entries`.

What the person enters is posted to `https://api.brevo.com/realms/partner/oauth/token` for a short-lived token, sent on every call as a Bearer token in `authorization` and asked for again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `clientId` | Client ID | the person |  |  | For your own Brevo account: the client ID of a machine-to-machine app (private, never public) granted account:read, transactional.email:read and transactional.email:write. |
| `clientSecret` | Client secret | the person, secret |  |  | The same app's client secret. Every send uses the plan's email credits. |

- Scopes asked: `account:read`, `transactional.email:read`, `transactional.email:write`.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.emails.list(…)`

`GET /smtp/emails` · [docs](<https://developers.brevo.com/reference/get-transac-emails-list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no | The recipient. |
| `templateId` | query | an integer | no |  |
| `messageId` | query | a string | no |  |
| `startDate` | query | a string | no | YYYY-MM-DD; needs `endDate`, at most a month apart (else the last 30 days). |
| `endDate` | query | a string | no | YYYY-MM-DD; needs `startDate`. |
| `limit` | query | an integer | no | 500 by default. |

Give every argument of at least one set: `email`; or `templateId`; or `messageId`.

Yields each record: an object with `uuid?` (a string), `messageId?` (a string), `email?` (a string), `subject?` (a string), `date?` (a string), `from?` (a string), `templateId?` (an integer).

Paged (`offset`), read with `for await`.

### `api.emails.get(…)`

`GET /smtp/emails/{uuid}` · [docs](<https://developers.brevo.com/reference/get-transac-email-content>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `uuid` | path | a string | yes |  |

Returns an object with `date` (a string), `email` (a string), `events` (a list, each an object with `name` (a string), `time` (a string)), `subject` (a string), `attachmentCount?` (an integer), `body?` (a string), `templateId?` (an integer), or `null` when it is not found.

### `api.domains.list(…)`

`GET /senders/domains` · [docs](<https://developers.brevo.com/reference/get-domains>)

Returns an object with `domains` (a list, each an object with `id` (a string), `domain_name?` (a string), `authenticated?` (a boolean), `verified?` (a boolean), `provider?` (a string)), `count?` (an integer), `current_page?` (an integer), `total_pages?` (an integer).

### `api.emails.create(…)`

`POST /smtp/email` · [docs](<https://developers.brevo.com/reference/send-transac-email>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sender` | body | an object with `email` (a string), `name?` (a string) | yes | The sender's address, and its name. |
| `to` | body | a list, each an object with `email` (a string), `name?` (a string) | yes |  |
| `subject` | body | a string | yes |  |
| `htmlContent` | body | a string | no | The HTML body, inline (no template): this or `textContent`, one of them. |
| `textContent` | body | a string | no | The plain-text body, inline: this or `htmlContent`, one of them. |

Give every argument of at least one set: `htmlContent`; or `textContent`.

Returns an object with `messageId?` (a string).

## Webhook

The `client-secret` header is the secret itself.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/brevo`.
