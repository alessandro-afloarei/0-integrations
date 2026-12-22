# Certn

Generated from [`src/catalogue/certn.ts`](../../src/catalogue/certn.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://centric-api-docs.certn.co/reference/authentication.md>
- Import: `import { certn } from '0-integrations/catalogue/certn'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}/api/public`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `authorization` header as `Api-Key {token}`; nothing to refresh or revoke.

| Field | Title | Entered by | Choices | Help |
|---|---|---|---|---|
| `host` | Region | the user | `api.ca.certn.co`, `api.uk.certn.co`, `api.au.certn.co`, `api.sandbox.certn.co`, `api-uk.sandbox.certn.co`, `api-au.sandbox.certn.co` | The key's instance: api.ca (North America), api.uk (Europe, Middle East and Africa) or api.au (Asia Pacific), or its sandbox host. Keys are made per region. |
| `apiKey` | API key | the user, secret |  | For your own Certn account: Certn's Service Agreement bars sharing the key with anyone unauthorized, your service providers included, unless Certn approves it in writing, so an app another company runs for you needs that approval. Made in the Integrations area of the Client Portal, in this region; it belongs to the customer account rather than a user and expires after a year. It reaches the whole account: it can order background checks, which invite the applicant by email, SMS or WhatsApp and may send them the report, cancel cases, respond to checks with identity documents, upload files, generate case reports, create packages, groups, tags and users (a new user gets an invitation email), activate and deactivate packages, deactivate groups, update, demote, deactivate and move users, and read applicants' input claims, check results, scores, reports, supplementary information, files, legacy cases and their reports, the account's users, audit and system events, and invoices. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.cases.list(…)`

`GET /cases/` · [docs](<https://centric-api-docs.certn.co/reference/cases.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `order_timeframe_after` | query | `string` | no | A date, YYYY-MM-DD. |
| `order_timeframe_before` | query | `string` | no | A date, YYYY-MM-DD. |
| `page_size` | query | `integer` | no | 10 by default, 100 at most. |

Yields `{ id: string; short_id: string; group: string; ordered_by?: string }`.

Paged (`page`), read with `for await`.

### `api.cases.get(…)`

`GET /cases/{id}/` · [docs](<https://centric-api-docs.certn.co/reference/cases.md>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; short_id: string; group: string; ordered_by?: string }` (or `null` on 404).

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-signature`.
Deduped on body `event_id`; deliveries without it are not deduped.
Handshake echoes query `challenge` as text (unsigned).

Webhook endpoint: `<baseUrl>/webhooks/certn`.
