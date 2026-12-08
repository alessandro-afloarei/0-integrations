# Certn

Generated from [`src/catalogue/certn.ts`](../../src/catalogue/certn.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://centric-api-docs.certn.co/reference/authentication.md>
- Id: `certn`, imported from `0-integrations/catalogue/certn`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}/api/public`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call in the `authorization` header as `Api-Key {token}`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Region | the person |  | `api.ca.certn.co`, `api.uk.certn.co`, `api.au.certn.co`, `api.sandbox.certn.co`, `api-uk.sandbox.certn.co`, `api-au.sandbox.certn.co` | The key's instance: api.ca (North America), api.uk (Europe, Middle East and Africa) or api.au (Asia Pacific), or its sandbox host. Keys are made per region. |
| `apiKey` | API key | the person, secret |  |  | For your own Certn account: Certn's Service Agreement bars sharing the key with anyone unauthorized, your service providers included, unless Certn approves it in writing, so an app another company runs for you needs that approval. Made in the Integrations area of the Client Portal, in this region; it belongs to the customer account rather than a user and expires after a year. It reaches the whole account: it can order background checks, which invite the applicant by email, SMS or WhatsApp and may send them the report, cancel cases, respond to checks with identity documents, upload files, generate case reports, create packages, groups, tags and users (a new user gets an invitation email), activate and deactivate packages, deactivate groups, update, demote, deactivate and move users, and read applicants' input claims, check results, scores, reports, supplementary information, files, legacy cases and their reports, the account's users, audit and system events, and invoices. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.cases.list(…)`

`GET /cases/` · [docs](<https://centric-api-docs.certn.co/reference/cases.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `order_timeframe_after` | query | a string | no | A date, YYYY-MM-DD. |
| `order_timeframe_before` | query | a string | no | A date, YYYY-MM-DD. |
| `page_size` | query | an integer | no | 10 by default, 100 at most. |

Yields each record: an object with `id` (a string), `short_id` (a string), `group` (a string), `ordered_by?` (a string).

Paged (`page`), read with `for await`.

### `api.cases.get(…)`

`GET /cases/{id}/` · [docs](<https://centric-api-docs.certn.co/reference/cases.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `short_id` (a string), `group` (a string), `ordered_by?` (a string), or `null` when it is not found.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-signature` header.
Each delivery is deduped on the body's `event_id`; a delivery without it is not deduped.
A handshake is answered with the `challenge` query parameter as text; it carries no signature.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/certn`.
