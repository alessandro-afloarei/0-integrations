# Baremetrics

Generated from [`src/catalogue/baremetrics.ts`](../../src/catalogue/baremetrics.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.baremetrics.com/reference/authentication>
- Import: `import { baremetrics } from '0-integrations/catalogue/baremetrics'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Environment | the user | `api.baremetrics.com` | `api.baremetrics.com`, `api-sandbox.baremetrics.com` | Production, or the sandbox for testing: each has its own API key. |
| `apiKey` | API key | the user, secret |  |  | Your API key from Settings, API (the sandbox shows its own). |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.sources.list(…)`

`GET /sources` · [docs](<https://developers.baremetrics.com/reference/sources>)

Returns `{ sources: { id: string; provider?: string }[] }`.

### `api.customers.list(…)`

`GET /{source_id}/customers` · [docs](<https://developers.baremetrics.com/reference/list-customers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `source_id` | path | `string` | yes | The source the object belongs to: an id from sources.list. |
| `search` | query | `string` | no | Matches the oid, email, notes and name. |
| `per_page` | query | `integer` | no | 30 by default, 200 at most. |
| `page` | query | `integer` | no | The page to answer (no page says whether they count from 0 or 1). |

Returns `{ customers: { oid: string; source_id?: string; name?: string; email?: string; notes?: string; created?: integer; is_active?: boolean; current_mrr?: integer }[]; meta?: { pagination?: { has_more?: boolean; page?: integer; per_page?: integer } } }`.

### `api.customers.get(…)`

`GET /{source_id}/customers/{oid}` · [docs](<https://developers.baremetrics.com/reference/show-customer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `source_id` | path | `string` | yes | The source the object belongs to: an id from sources.list. |
| `oid` | path | `string` | yes |  |

Returns `{ customer: { oid: string; source_id?: string; name?: string; email?: string; notes?: string; created?: integer; is_active?: boolean; current_mrr?: integer } }`.

### `api.customers.create(…)`

`POST /{source_id}/customers` · [docs](<https://developers.baremetrics.com/reference/create-customer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `source_id` | path | `string` | yes | The source the object belongs to: an id from sources.list. |
| `oid` | body | `string` | yes | Your unique id for the customer. |
| `name` | body | `string` | no |  |
| `email` | body | `string` | no | Baremetrics uses it to look up extra profile information. |
| `notes` | body | `string` | no |  |

Returns `{ customer: { oid: string; source_id?: string; name?: string; email?: string; notes?: string; created?: integer; is_active?: boolean; current_mrr?: integer } }`.

### `api.subscriptions.list(…)`

`GET /{source_id}/subscriptions` · [docs](<https://developers.baremetrics.com/reference/list-subscriptions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `source_id` | path | `string` | yes | The source the object belongs to: an id from sources.list. |
| `customer_oid` | query | `string` | no |  |
| `per_page` | query | `integer` | no | 30 by default, 200 at most. |
| `page` | query | `integer` | no | The page to answer (no page says whether they count from 0 or 1). |

Returns `{ subscriptions: { oid: string; source_id?: string; customer?: { oid?: string; email?: string }; plan?: { oid?: string; name?: string }; active?: boolean; started_at?: integer; canceled_at?: integer; quantity?: integer }[]; meta?: { pagination?: { has_more?: boolean; page?: integer; per_page?: integer } } }`.

### `api.subscriptions.get(…)`

`GET /{source_id}/subscriptions/{oid}` · [docs](<https://developers.baremetrics.com/reference/show-subscription>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `source_id` | path | `string` | yes | The source the object belongs to: an id from sources.list. |
| `oid` | path | `string` | yes |  |

Returns `{ subscription: { oid: string; source_id?: string; customer?: { oid?: string; email?: string }; plan?: { oid?: string; name?: string }; active?: boolean; started_at?: integer; canceled_at?: integer; quantity?: integer } }`.

### `api.plans.list(…)`

`GET /{source_id}/plans` · [docs](<https://developers.baremetrics.com/reference/list-plans>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `source_id` | path | `string` | yes | The source the object belongs to: an id from sources.list. |
| `per_page` | query | `integer` | no | 30 by default, 200 at most. |
| `page` | query | `integer` | no | The page to answer (no page says whether they count from 0 or 1). |

Returns `{ plans: { oid: string; source_id?: string; name?: string; interval?: string; interval_count?: integer; active?: boolean }[]; meta?: { pagination?: { has_more?: boolean; page?: integer; per_page?: integer } } }`.

### `api.charges.list(…)`

`GET /{source_id}/charges` · [docs](<https://developers.baremetrics.com/reference/list-charges>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `source_id` | path | `string` | yes | The source the object belongs to: an id from sources.list. |
| `customer_oid` | query | `string` | no |  |
| `subscription_oid` | query | `string` | no |  |
| `per_page` | query | `integer` | no | 30 by default, 200 at most. |
| `page` | query | `integer` | no | The page to answer (no page says whether they count from 0 or 1). |

Returns `{ charges: { oid: string; source_id?: string; status?: string; created?: integer; amount?: integer; currency?: string; customer?: { oid?: string; email?: string } }[]; meta?: { pagination?: { has_more?: boolean; page?: integer; per_page?: integer } } }`.

### `api.charges.get(…)`

`GET /{source_id}/charges/{oid}` · [docs](<https://developers.baremetrics.com/reference/show-charge>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `source_id` | path | `string` | yes | The source the object belongs to: an id from sources.list. |
| `oid` | path | `string` | yes |  |

Returns `{ charge: { oid: string; source_id?: string; status?: string; created?: integer; amount?: integer; currency?: string; customer?: { oid?: string; email?: string } } }`.

### `api.refunds.list(…)`

`GET /{source_id}/refunds` · [docs](<https://developers.baremetrics.com/reference/list-refunds>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `source_id` | path | `string` | yes | The source the object belongs to: an id from sources.list. |
| `per_page` | query | `integer` | no | 30 by default, 200 at most. |
| `page` | query | `integer` | no | The page to answer (no page says whether they count from 0 or 1). |

Returns `{ refunds: { oid: string; source_id?: string; charge_oid?: string; created?: integer; amount?: integer; customer?: { oid?: string; email?: string } }[]; meta?: { pagination?: { has_more?: boolean; page?: integer; per_page?: integer } } }`.

### `api.refunds.get(…)`

`GET /{source_id}/refunds/{oid}` · [docs](<https://developers.baremetrics.com/reference/show-refund>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `source_id` | path | `string` | yes | The source the object belongs to: an id from sources.list. |
| `oid` | path | `string` | yes |  |

Returns `{ oid: string; source_id?: string; charge_oid?: string; created?: integer; amount?: integer; customer?: { oid?: string; email?: string } }`.
