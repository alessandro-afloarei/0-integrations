# Rewardful

Generated from [`src/catalogue/rewardful.ts`](../../src/catalogue/rewardful.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `rewardful`, imported from `0-integrations/catalogue/rewardful`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.rewardful.com/rest-api/overview
- Base URL: `https://api.getrewardful.com/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiSecret` | API Secret | the person, secret |  |  | For your own Rewardful account: Rewardful offers no sign-in for an app that other Rewardful accounts use, and its API page says not to share the API Secret with third parties. Its terms bar developing "applications that interact with the Rewardful Platform without our prior written consent", while its developer pages invite your own application to call this API. The API Secret is on your Company Settings page. Rewardful says it grants full access to your account, and there is no narrower or read-only secret: besides reading your campaigns, affiliates (with their names, emails, PayPal and Wise emails and links), affiliate coupons (with their codes), referrals (with their customers' names and emails), sales, commissions and payouts, it creates and updates campaigns, affiliates and affiliate links, creates affiliate coupons, makes a one-time link that signs an affiliate in to their dashboard, turns referrals into leads, creates and updates sales (which commissions are calculated on), updates commissions (marking them paid) and deletes them for good, and marks payouts and all their commissions as paid. |

```ts
import { rewardful } from '0-integrations/catalogue/rewardful';

// In integrations({ ... }):
entries: [rewardful],

// The person's form posts { secret: { apiSecret } } to https://app.example.com/api/integrations/connect/rewardful.
const api = await app.open(rewardful, connectionId, owner);
const answer = await api?.campaigns.list();
```

## Operations

A key ending in `?` may be missing or null.

### `campaigns.list`

`GET /campaigns` · [docs](https://developers.rewardful.com/rest-api/campaigns/list-campaigns)

Returns an object with `data` (a list, each an object with `id` (a string), `name?` (a string), `reward_type?` (a string), `commission_percent?` (a number), `commission_amount_cents?` (an integer), `commission_amount_currency?` (a string), `created_at?` (a string), `updated_at?` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `affiliates.list`

`GET /affiliates` · [docs](https://developers.rewardful.com/rest-api/affiliates/list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `campaign_id` | query | a string | no | Only this campaign's affiliates. |
| `email` | query | a string | no | The affiliate with this email: a list of one, or none. |
| `limit` | query | an integer | no | 25 by default, at most 100. |

Returns an object with `data` (a list, each an object with `id` (a string), `first_name?` (a string), `last_name?` (a string), `email?` (a string), `state?` (a string), `created_at?` (a string), `updated_at?` (a string), `campaign?` (an object with `id?` (a string), `name?` (a string))).

Paged (`page`): a walk reads the records at `data`.

### `affiliates.get`

`GET /affiliates/{id}` · [docs](https://developers.rewardful.com/rest-api/affiliates/retrieve)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `first_name?` (a string), `last_name?` (a string), `email?` (a string), `state?` (a string), `created_at?` (a string), `updated_at?` (a string), `campaign?` (an object with `id?` (a string), `name?` (a string)), or null when it is not found.

### `referrals.list`

`GET /referrals` · [docs](https://developers.rewardful.com/rest-api/referrals/list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `affiliate_id` | query | a string | no | Only this affiliate's. |
| `conversion_state` | query | a string | no | visitor, lead or conversion; `conversion_state[]` for several. |
| `updated_since` | query | a string | no | Updated after this ISO 8601 time. |
| `updated_until` | query | a string | no | Updated before this ISO 8601 time. |
| `limit` | query | an integer | no | 25 by default, at most 100. |

Returns an object with `data` (a list, each an object with `id` (a string), `conversion_state?` (a string), `visits?` (an integer), `created_at?` (a string), `became_lead_at?` (a string), `became_conversion_at?` (a string), `expires_at?` (a string), `affiliate?` (an object with `id?` (a string))).

Paged (`page`): a walk reads the records at `data`.

### `commissions.list`

`GET /commissions` · [docs](https://developers.rewardful.com/rest-api/commissions/list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `affiliate_id` | query | a string | no | Only this affiliate's. |
| `state` | query | a string, one of `due`, `pending`, `paid`, `voided` | no |  |
| `limit` | query | an integer | no | 25 by default, at most 100. |

Returns an object with `data` (a list, each an object with `id` (a string), `amount?` (an integer), `currency?` (a string), `state?` (a string), `due_at?` (a string), `paid_at?` (a string), `voided_at?` (a string), `created_at?` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `payouts.list`

`GET /payouts` · [docs](https://developers.rewardful.com/rest-api/payouts/list-payouts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `affiliate_id` | query | a string | no | Only this affiliate's. |
| `state` | query | a string, one of `pending`, `due`, `processing`, `paid` | no |  |

Returns an object with `data` (a list, each an object with `id` (a string), `amount?` (an integer), `currency?` (a string), `state?` (a string), `paid_at?` (a string), `created_at?` (a string), `updated_at?` (a string), `affiliate?` (an object with `id?` (a string))).

Paged (`page`): a walk reads the records at `data`.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-rewardful-signature` header.
Each delivery is deduped on `event.id`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/rewardful` once `webhooks: { secrets: { rewardful: secret } }` holds the secret.
