# Resend

Generated from [`src/catalogue/resend.ts`](../../src/catalogue/resend.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `resend`, imported from `0-integrations/catalogue/resend`
- Categories: mail
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://resend.com/docs/api-reference/introduction
- Base URL: `https://api.resend.com`

## Sign-in

### OAuth 2

The person consents at `https://api.resend.com/oauth/authorize`; the code is exchanged at `https://api.resend.com/oauth/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Resend team: a Full access key (a Sending access key cannot read emails or domains). It sends mail from the team's verified domains, and every send counts toward the plan's email quotas. |

- Scopes asked: `full_access`.
- Refresh: a grant with a refresh token is refreshed at `https://api.resend.com/oauth/token`.
- Revoke: RFC 7009 at `https://api.resend.com/oauth/revoke`, the refresh token.

```ts
import { resend } from '0-integrations/catalogue/resend';

// In integrations({ ... }):
entries: [resend],
oauth: { resend: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/resend; the person starts with a form posted to https://app.example.com/api/integrations/connect/resend.
const api = await app.open(resend, connectionId, owner);
const answer = await api?.emails.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Resend team: a Full access key (a Sending access key cannot read emails or domains). It sends mail from the team's verified domains, and every send counts toward the plan's email quotas. |

```ts
import { resend } from '0-integrations/catalogue/resend';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(resend, 'key')],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/resend.
const api = await app.open(resend, connectionId, owner);
const answer = await api?.emails.list();
```

## Operations

A key ending in `?` may be missing or null.

### `emails.list`

`GET /emails` · [docs](https://resend.com/docs/api-reference/emails/list-emails)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 20 by default, at most 100. |

Returns an object with `has_more?` (a boolean), `data` (a list, each an object with `id` (a string), `message_id?` (a string), `from?` (a string), `to?` (a list, each a string), `subject?` (a string), `created_at?` (a string), `last_event?` (a string)).

Paged (`last`): a walk reads the records at `data`.

### `emails.get`

`GET /emails/{id}` · [docs](https://resend.com/docs/api-reference/emails/retrieve-email)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `message_id?` (a string), `from?` (a string), `to?` (a list, each a string), `subject?` (a string), `created_at?` (a string), `last_event?` (a string), or null when it is not found.

### `domains.list`

`GET /domains` · [docs](https://resend.com/docs/api-reference/domains/list-domains)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | At most 100; without it every domain is returned in one page. |

Returns an object with `has_more?` (a boolean), `data` (a list, each an object with `id` (a string), `name?` (a string), `status?` (a string), `created_at?` (a string), `region?` (a string)).

Paged (`last`): a walk reads the records at `data`.

### `emails.create`

`POST /emails` · [docs](https://resend.com/docs/api-reference/emails/send-email)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `from` | body | a string | yes | The sender, an address or "Name <address>". |
| `to` | body | a list, each a string | yes | A list of recipient addresses, one to 50. |
| `subject` | body | a string | yes |  |
| `html` | body | a string | no |  |
| `text` | body | a string | no |  |
| `idempotency-key` | header | a string | no | Up to 256 characters, unique per send: within 24 hours a repeat of a finished send answers as the first did; a 409 if the body differs or the first is in progress. |

Returns an object with `id` (a string).

## Webhook

Standard Webhooks: the secret base64, after an optional `whsec_`.
Each delivery is deduped on the `svix-id` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/resend` once `webhooks: { secrets: { resend: secret } }` holds the secret.
