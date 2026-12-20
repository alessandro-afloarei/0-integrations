# Rewardful

Generated from [`src/catalogue/rewardful.ts`](../../src/catalogue/rewardful.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.rewardful.com/rest-api/overview>
- Import: `import { rewardful } from '0-integrations/catalogue/rewardful'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.getrewardful.com/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{apiSecret}` and an empty password; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiSecret` | API Secret | the user, secret | For your own Rewardful account: Rewardful offers no sign-in for an app that other Rewardful accounts use, and its API page says not to share the API Secret with third parties. Its terms bar developing "applications that interact with the Rewardful Platform without our prior written consent", while its developer pages invite your own application to call this API. The API Secret is on your Company Settings page. Rewardful says it grants full access to your account, and there is no narrower or read-only secret: besides reading your campaigns, affiliates (with their names, emails, PayPal and Wise emails and links), affiliate coupons (with their codes), referrals (with their customers' names and emails), sales, commissions and payouts, it creates and updates campaigns, affiliates and affiliate links, creates affiliate coupons, makes a one-time link that signs an affiliate in to their dashboard, turns referrals into leads, creates and updates sales (which commissions are calculated on), updates commissions (marking them paid) and deletes them for good, and marks payouts and all their commissions as paid. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.campaigns.list(…)`

`GET /campaigns` · [docs](<https://developers.rewardful.com/rest-api/campaigns/list-campaigns>)

Yields `{ id: string; name?: string; reward_type?: string; commission_percent?: number; commission_amount_cents?: integer; commission_amount_currency?: string; created_at?: string; updated_at?: string }`.

Paged (`page`), read with `for await`.

### `api.affiliates.list(…)`

`GET /affiliates` · [docs](<https://developers.rewardful.com/rest-api/affiliates/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `campaign_id` | query | `string` | no | Only this campaign's affiliates. |
| `email` | query | `string` | no | The affiliate with this email: a list of one, or none. |
| `limit` | query | `integer` | no | 25 by default, at most 100. |

Yields `{ id: string; first_name?: string; last_name?: string; email?: string; state?: string; created_at?: string; updated_at?: string; campaign?: { id?: string; name?: string } }`.

Paged (`page`), read with `for await`.

### `api.affiliates.get(…)`

`GET /affiliates/{id}` · [docs](<https://developers.rewardful.com/rest-api/affiliates/retrieve>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; first_name?: string; last_name?: string; email?: string; state?: string; created_at?: string; updated_at?: string; campaign?: { id?: string; name?: string } }` (or `null` on 404).

### `api.referrals.list(…)`

`GET /referrals` · [docs](<https://developers.rewardful.com/rest-api/referrals/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `affiliate_id` | query | `string` | no | Only this affiliate's. |
| `conversion_state` | query | `string` | no | visitor, lead or conversion; `conversion_state[]` for several. |
| `updated_since` | query | `string` | no | Updated after this ISO 8601 time. |
| `updated_until` | query | `string` | no | Updated before this ISO 8601 time. |
| `limit` | query | `integer` | no | 25 by default, at most 100. |

Yields `{ id: string; conversion_state?: string; visits?: integer; created_at?: string; became_lead_at?: string; became_conversion_at?: string; expires_at?: string; affiliate?: { id?: string } }`.

Paged (`page`), read with `for await`.

### `api.commissions.list(…)`

`GET /commissions` · [docs](<https://developers.rewardful.com/rest-api/commissions/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `affiliate_id` | query | `string` | no | Only this affiliate's. |
| `state` | query | `string` (`due`, `pending`, `paid`, `voided`) | no |  |
| `limit` | query | `integer` | no | 25 by default, at most 100. |

Yields `{ id: string; amount?: integer; currency?: string; state?: string; due_at?: string; paid_at?: string; voided_at?: string; created_at?: string }`.

Paged (`page`), read with `for await`.

### `api.payouts.list(…)`

`GET /payouts` · [docs](<https://developers.rewardful.com/rest-api/payouts/list-payouts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `affiliate_id` | query | `string` | no | Only this affiliate's. |
| `state` | query | `string` (`pending`, `due`, `processing`, `paid`) | no |  |

Yields `{ id: string; amount?: integer; currency?: string; state?: string; paid_at?: string; created_at?: string; updated_at?: string; affiliate?: { id?: string } }`.

Paged (`page`), read with `for await`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-rewardful-signature`.
Deduped on body `event.id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/rewardful`.
