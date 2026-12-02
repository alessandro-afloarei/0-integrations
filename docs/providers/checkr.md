# Checkr

Generated from [`src/catalogue/checkr.ts`](../../src/catalogue/checkr.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `checkr`, imported from `0-integrations/catalogue/checkr`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.checkr.com/partners/getting-started
- Base URL: `https://api.checkr.com/v1`

## Sign-in

### OAuth 2

The person consents at `https://partners.checkr.com/authorize/{clientId}`; the code is exchanged at `https://api.checkr.com/oauth/tokens`.

Before consenting, the person reads: “Only a Checkr user with the Admin role can connect an existing Checkr account. Its token is an account-level key for your whole Checkr account, valid until revoked: it can read candidates' birth dates, the last four digits of their SSNs, their driver licence numbers, postal addresses, mothers' maiden names and adjudications, read reports with their results, and order new background checks.”

- Scopes asked: —.
- Refresh: a grant with a refresh token is refreshed at `https://api.checkr.com/oauth/tokens`.
- Revoke: a call carrying the access token, `POST /deauthorize`.

```ts
import { checkr } from '0-integrations/catalogue/checkr';

// In integrations({ ... }):
entries: [checkr],
oauth: { checkr: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/checkr; the person starts with a form posted to https://app.example.com/api/integrations/connect/checkr.
const api = await app.open(checkr, connectionId, owner);
const answer = await api?.candidates.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Checkr account: its Customer Agreement bars sharing API keys with your service providers unless Checkr approves it in writing. |

```ts
import { checkr } from '0-integrations/catalogue/checkr';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(checkr, 'key')],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/checkr.
const api = await app.open(checkr, connectionId, owner);
const answer = await api?.candidates.list();
```

## Operations

A key ending in `?` may be missing or null.

### `candidates.list`

`GET /candidates` · [docs](https://docs.checkr.com/apis/openapi/candidates/listofcandidates)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 25 by default, at most 100. |
| `custom_id` | query | a string | no |  |

Returns an object with `data` (a list, each an object with `id` (a string), `custom_id?` (a string), `report_ids?` (a list, each a string), `uri?` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `candidates.get`

`GET /candidates/{id}` · [docs](https://docs.checkr.com/apis/openapi/candidates/getcandidate)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `custom_id?` (a string), `report_ids?` (a list, each a string), `uri?` (a string).

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-checkr-signature` header.
Each delivery is deduped on `id`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/checkr` once `webhooks: { secrets: { checkr: secret } }` holds the secret.
