# Certn

Generated from [`src/catalogue/certn.ts`](../../src/catalogue/certn.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `certn`, imported from `0-integrations/catalogue/certn`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://centric-api-docs.certn.co/reference/authentication.md
- Base URL: `https://{host}/api/public`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Region | the person |  | `api.ca.certn.co`, `api.uk.certn.co`, `api.au.certn.co`, `api.sandbox.certn.co`, `api-uk.sandbox.certn.co`, `api-au.sandbox.certn.co` | The key's instance: api.ca (North America), api.uk (Europe, Middle East and Africa) or api.au (Asia Pacific), or its sandbox host. Keys are made per region. |
| `apiKey` | API key | the person, secret |  |  | For your own Certn account: Certn's Service Agreement bars sharing the key with anyone unauthorized, your service providers included, unless Certn approves it in writing, so an app another company runs for you needs that approval. Made in the Integrations area of the Client Portal, in this region; it belongs to the customer account rather than a user and expires after a year. It reaches the whole account: it can order background checks, which invite the applicant by email, SMS or WhatsApp and may send them the report, cancel cases, respond to checks with identity documents, upload files, generate case reports, create packages, groups, tags and users (a new user gets an invitation email), activate and deactivate packages, deactivate groups, update, demote, deactivate and move users, and read applicants' input claims, check results, scores, reports, supplementary information, files, legacy cases and their reports, the account's users, audit and system events, and invoices. |

```ts
import { certn } from '0-integrations/catalogue/certn';

// In integrations({ ... }):
entries: [certn],

// The person's form posts { secret: { apiKey }, values: { host } } to https://app.example.com/api/integrations/connect/certn.
const api = await app.open(certn, connectionId, owner);
const answer = await api?.cases.list();
```

## Operations

A key ending in `?` may be missing or null.

### `cases.list`

`GET /cases/` · [docs](https://centric-api-docs.certn.co/reference/cases.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `order_timeframe_after` | query | a string | no | A date, YYYY-MM-DD. |
| `order_timeframe_before` | query | a string | no | A date, YYYY-MM-DD. |
| `page_size` | query | an integer | no | 10 by default, 100 at most. |

Returns an object with `results` (a list, each an object with `id` (a string), `short_id` (a string), `group` (a string), `ordered_by?` (a string)).

Paged (`page`): a walk reads the records at `results`.

### `cases.get`

`GET /cases/{id}/` · [docs](https://centric-api-docs.certn.co/reference/cases.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `short_id` (a string), `group` (a string), `ordered_by?` (a string), or null when it is not found.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-signature` header.
Each delivery is deduped on `event_id`.
A handshake is answered with the `challenge` query parameter as text; it carries no signature.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/certn` once `webhooks: { secrets: { certn: secret } }` holds the secret.
