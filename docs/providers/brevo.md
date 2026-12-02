# Brevo

Generated from [`src/catalogue/brevo.ts`](../../src/catalogue/brevo.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `brevo`, imported from `0-integrations/catalogue/brevo`
- Categories: mail
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.brevo.com/docs/apps-public-apps
- Base URL: `https://api.brevo.com/v3`

## Sign-in

### OAuth 2

The person consents at `https://oauth.brevo.com/realms/partner/oauth/authorize`; the code is exchanged at `https://oauth.brevo.com/realms/partner/oauth/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Brevo account (an app for other Brevo accounts connects with the OAuth 2 sign-in): an API key from SMTP & API settings, then API keys (shown once). Every send uses the plan's email credits. |

- Scopes asked: `account:read`, `transactional.email:read`, `transactional.email:write`.
- Refresh: a grant with a refresh token is refreshed at `https://oauth.brevo.com/realms/partner/oauth/token`.
- Revoke: none declared.

```ts
import { brevo } from '0-integrations/catalogue/brevo';

// In integrations({ ... }):
entries: [brevo],
oauth: { brevo: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/brevo; the person starts with a form posted to https://app.example.com/api/integrations/connect/brevo.
const api = await app.open(brevo, connectionId, owner);
const answer = await api?.emails.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Brevo account (an app for other Brevo accounts connects with the OAuth 2 sign-in): an API key from SMTP & API settings, then API keys (shown once). Every send uses the plan's email credits. |

```ts
import { brevo } from '0-integrations/catalogue/brevo';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(brevo, 'key')],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/brevo.
const api = await app.open(brevo, connectionId, owner);
const answer = await api?.emails.list();
```

### Token

What the person enters is posted to `https://api.brevo.com/realms/partner/oauth/token` for a short-lived token, asked again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `clientId` | Client ID | the person |  |  | For your own Brevo account: the client ID of a machine-to-machine app (private, never public) granted account:read, transactional.email:read and transactional.email:write. |
| `clientSecret` | Client secret | the person, secret |  |  | The same app's client secret. Every send uses the plan's email credits. |

```ts
import { brevo } from '0-integrations/catalogue/brevo';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(brevo, 'token')],

// The person's form posts { secret: { clientSecret }, values: { clientId } } to https://app.example.com/api/integrations/connect/brevo.
const api = await app.open(brevo, connectionId, owner);
const answer = await api?.emails.list();
```

## Operations

A key ending in `?` may be missing or null.

### `emails.list`

`GET /smtp/emails` · [docs](https://developers.brevo.com/reference/get-transac-emails-list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no | The recipient. |
| `templateId` | query | an integer | no |  |
| `messageId` | query | a string | no |  |
| `startDate` | query | a string | no | YYYY-MM-DD; needs `endDate`, at most a month apart (else the last 30 days). |
| `endDate` | query | a string | no | YYYY-MM-DD; needs `startDate`. |
| `limit` | query | an integer | no | 500 by default. |

Give every argument of at least one set: `email`; or `templateId`; or `messageId`.

Returns an object with `count?` (an integer), `transactionalEmails?` (a list, each an object with `uuid?` (a string), `messageId?` (a string), `email?` (a string), `subject?` (a string), `date?` (a string), `from?` (a string), `templateId?` (an integer)).

Paged (`offset`): a walk reads the records at `transactionalEmails`.

### `emails.get`

`GET /smtp/emails/{uuid}` · [docs](https://developers.brevo.com/reference/get-transac-email-content)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `uuid` | path | a string | yes |  |

Returns an object with `date` (a string), `email` (a string), `events` (a list, each an object with `name` (a string), `time` (a string)), `subject` (a string), `attachmentCount?` (an integer), `body?` (a string), `templateId?` (an integer), or null when it is not found.

### `domains.list`

`GET /senders/domains` · [docs](https://developers.brevo.com/reference/get-domains)

Returns an object with `domains` (a list, each an object with `id` (a string), `domain_name?` (a string), `authenticated?` (a boolean), `verified?` (a boolean), `provider?` (a string)), `count?` (an integer), `current_page?` (an integer), `total_pages?` (an integer).

### `emails.create`

`POST /smtp/email` · [docs](https://developers.brevo.com/reference/send-transac-email)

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

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/brevo` once `webhooks: { secrets: { brevo: secret } }` holds the secret.
