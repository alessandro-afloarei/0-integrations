# Customer.io

Generated from [`src/catalogue/customerio.ts`](../../src/catalogue/customerio.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.customer.io/accounts/settings/managing-credentials>
- Import: `import { customerio } from '0-integrations/catalogue/customerio'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Region | the user | `api.customer.io` | `api.customer.io`, `api-eu.customer.io` | Where the account's data is: api.customer.io for the US, api-eu.customer.io for the EU (a key starting sk\_eu\_). |
| `apiKey` | Private API key | the user, secret |  |  | A private key (sk\_) from Account Settings, API Credentials, which needs the Manage API credentials permission; not one limited to audit logs. It is shown once, and reaches its one workspace. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.segments.list(…)`

`GET /segments` · [docs](<https://docs.customer.io/integrations/api/app/tag/segments/listSegments>)

Returns `{ segments: { id: integer; name?: string; description?: string; type?: string; state?: string; created_at?: integer; updated_at?: integer }[] }`.

### `api.customers.search(…)`

`POST /customers` · [docs](<https://docs.customer.io/integrations/api/app/tag/customers/getPeopleFilter>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | body | `unknown` | yes | One of and, or, not, segment ({ id }) or attribute ({ field, operator: eq or exists, value }), nested. |
| `limit` | query | `integer` | no | 50 by default, at most 1000. |

Yields `{ cio_id: string; email?: string; id?: string }`.

Paged (`cursor`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{customer_id}/attributes` · [docs](<https://docs.customer.io/integrations/api/app/tag/customers/getPersonAttributes>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | path | `string` | yes | The person's id, or with id\_type their email, phone or cio\_id. |
| `id_type` | query | `string` (`id`, `email`, `phone`, `cio_id`) | no | id by default; email and phone only where the workspace has them as identifiers. |

Returns `{ customer: { id?: string; identifiers?: { cio_id?: string; email?: string; id?: string }; attributes?: unknown } }` (or `null` on 404).

### `api.newsletters.list(…)`

`GET /newsletters` · [docs](<https://docs.customer.io/integrations/api/app/tag/newsletters/listNewsletters>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `limit` | query | `integer` | no |
| `sort` | query | `string` (`asc`, `desc`) | no |

Yields `{ id: integer; name?: string; type?: string; send_state?: string; created?: integer; updated?: integer; scheduled_at?: integer; sent_at?: integer }`.

Paged (`cursor`), read with `for await`.

### `api.newsletters.get(…)`

`GET /newsletters/{newsletter_id}` · [docs](<https://docs.customer.io/integrations/api/app/tag/newsletters/getNewsletters>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `newsletter_id` | path | `integer` | yes |

Returns `{ newsletter: { id: integer; name?: string; type?: string; send_state?: string; created?: integer; updated?: integer; scheduled_at?: integer; sent_at?: integer } }` (or `null` on 404).

## Webhook

HMAC-SHA256 of `v0:{timestamp}:{body}` (hex) in `x-cio-signature`.
Timestamp in `x-cio-timestamp` (signed, age unchecked).
Deduped on body `event_id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/customerio`.
