# FirstPromoter

Generated from [`src/catalogue/firstpromoter.ts`](../../src/catalogue/firstpromoter.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.firstpromoter.com/api-reference-v2/api-admin/authentication>
- Import: `import { firstpromoter } from '0-integrations/catalogue/firstpromoter'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.firstpromoter.com/api/v2/company`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accountId` | Account ID | the user | In your FirstPromoter dashboard, under Settings, Integrations, in the same API panel as your keys. It is sent with every request as the ACCOUNT-ID header. |
| `apiKey` | API key | the user, secret | From Settings, Integrations, Manage API Keys in your FirstPromoter dashboard (Add new Key). Choose the Read-only access level: it reads every resource but impersonation, API keys, SSO settings and the AI assistant (each promoter's profile with their phone, address, VAT ID and tax forms, each referral's email and name, and payout details included), and FirstPromoter refuses any request that is not GET or HEAD. A Full access key, the default, can also create, update, accept, reject, block, archive, restore and move promoters and assign their parents (adds and moves can send campaign emails), create, update, move, approve, disable, enable and delete referrals and import their Stripe sales, create, update, approve, deny, fulfil and delete commissions and generate payouts from them, mark payouts paid or unpaid and delete them, create, pay and delete payments batches, create and send emails to promoters, sign contract documents on a promoter's behalf, manage payout methods, invoices, rewards, products, assets, contracts and webhooks, create, update and delete campaigns, update promoter campaigns, create, update and archive Stripe promo codes, track leads, sales, refunds and cancellations, and sign promoters in to an embedded dashboard; a key with a team role does what that role allows. To receive webhooks, add an x-webhook-token header holding a secret of your own to the webhook in Settings, Integrations, Webhooks, and give the app the same secret. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.campaigns.list(…)`

`GET /campaigns` · [docs](<https://docs.firstpromoter.com/api-reference-v2/api-advanced/campaigns-api/openapi-v2-campaigns.json>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | 10 by default, at most 50. |

Yields `{ id: integer; name?: string; is_private?: boolean; is_default?: boolean }`.

Paged (`page`), read with `for await`.

### `api.promoters.list(…)`

`GET /promoters` · [docs](<https://docs.firstpromoter.com/api-reference-v2/api-admin/promoters/get-available-promoters>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `q` | query | `string` | no | Searches email, name or ref\_id. |
| `per_page` | query | `integer` | no | 25 by default for most lists. |

Yields `{ id: integer; email?: string; name?: string; is_confirmed?: boolean; joined_at?: string; archived_at?: string }`.

Paged (`page`), read with `for await`.

### `api.promoters.get(…)`

`GET /promoters/{id}` · [docs](<https://docs.firstpromoter.com/api-reference-v2/api-admin/promoters/get-promoter-details>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes | The promoter's numeric id, or the value find\_by names. |
| `find_by` | query | `string` (`email`, `cust_id`, `ref_token`, `promo_code`) | no | What id holds; a value not found answers 422 invalid\_params, not null. |

Returns `{ id: integer; email?: string; name?: string; is_confirmed?: boolean; joined_at?: string; archived_at?: string }` (or `null` on 404).

### `api.referrals.list(…)`

`GET /referrals` · [docs](<https://docs.firstpromoter.com/api-reference-v2/api-admin/referrals/get-referrals>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filters[type]` | query | `string` (`lead`, `customer`) | no |  |
| `filters[state]` | query | `string` (`subscribed`, `signup`, `active`, `cancelled`, `refunded`, `denied`, `pending`, `moved`) | no |  |
| `filters[promoter_id]` | query | `string` | no | Only this promoter's. |
| `per_page` | query | `integer` | no | 25 by default for most lists. |

Yields `{ id: integer; state?: string; entry_source?: string; created_at?: string; customer_since?: string; is_expired?: boolean; promoter_campaign?: { id?: integer; campaign_id?: integer; promoter_id?: integer } }`.

Paged (`page`), read with `for await`.

### `api.commissions.list(…)`

`GET /commissions` · [docs](<https://docs.firstpromoter.com/api-reference-v2/api-admin/commissions/get-all-commissions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filters[status]` | query | `string` (`pending`, `approved`, `denied`) | no |  |
| `filters[promoter_id]` | query | `integer` | no | Only this promoter's. |
| `per_page` | query | `integer` | no | 25 by default for most lists. |

Yields `{ id: integer; status?: string; amount?: integer; unit?: string; is_paid?: boolean; created_at?: string; promoter_campaign?: { id?: integer; promoter_id?: integer }; referral?: { id?: integer } }`.

Paged (`page`), read with `for await`.

### `api.payouts.list(…)`

`GET /payouts` · [docs](<https://docs.firstpromoter.com/api-reference-v2/api-admin/payouts/get-all-payouts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filters[status]` | query | `string` (`pending`, `completed`, `failed`, `processing`, `cancelled`) | no |  |
| `filters[promoter_id]` | query | `integer` | no | Only this promoter's. |
| `per_page` | query | `integer` | no | 25 by default for most lists. |

Yields `{ id: integer; status?: string; amount?: number; unit?: string; period_start?: string; period_end?: string; paid_at?: string; promoter?: { id?: integer } }`.

Paged (`page`), read with `for await`.

## Webhook

Header `x-webhook-token` matches the shared secret.
Deduped on `x-event-id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/firstpromoter`.
