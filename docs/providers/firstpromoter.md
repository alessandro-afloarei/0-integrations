# FirstPromoter

Generated from [`src/catalogue/firstpromoter.ts`](../../src/catalogue/firstpromoter.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `firstpromoter`, imported from `0-integrations/catalogue/firstpromoter`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.firstpromoter.com/api-reference-v2/api-admin/authentication
- Base URL: `https://api.firstpromoter.com/api/v2/company`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accountId` | Account ID | the person |  |  | In your FirstPromoter dashboard, under Settings, Integrations, in the same API panel as your keys. It is sent with every request as the ACCOUNT-ID header. |
| `apiKey` | API key | the person, secret |  |  | From Settings, Integrations, Manage API Keys in your FirstPromoter dashboard (Add new Key). Choose the Read-only access level: it reads every resource but impersonation, API keys, SSO settings and the AI assistant (each promoter's profile with their phone, address, VAT ID and tax forms, each referral's email and name, and payout details included), and FirstPromoter refuses any request that is not GET or HEAD. A Full access key, the default, can also create, update, accept, reject, block, archive, restore and move promoters and assign their parents (adds and moves can send campaign emails), create, update, move, approve, disable, enable and delete referrals and import their Stripe sales, create, update, approve, deny, fulfil and delete commissions and generate payouts from them, mark payouts paid or unpaid and delete them, create, pay and delete payments batches, create and send emails to promoters, sign contract documents on a promoter's behalf, manage payout methods, invoices, rewards, products, assets, contracts and webhooks, create, update and delete campaigns, update promoter campaigns, create, update and archive Stripe promo codes, track leads, sales, refunds and cancellations, and sign promoters in to an embedded dashboard; a key with a team role does what that role allows. To receive webhooks, add an x-webhook-token header holding a secret of your own to the webhook in Settings, Integrations, Webhooks, and give the app the same secret. |

```ts
import { firstpromoter } from '0-integrations/catalogue/firstpromoter';

// In integrations({ ... }):
entries: [firstpromoter],

// The person's form posts { secret: { apiKey }, values: { accountId } } to https://app.example.com/api/integrations/connect/firstpromoter.
const api = await app.open(firstpromoter, connectionId, owner);
const answer = await api?.campaigns.list();
```

## Operations

A key ending in `?` may be missing or null.

### `campaigns.list`

`GET /campaigns` · [docs](https://docs.firstpromoter.com/api-reference-v2/api-advanced/campaigns-api/openapi-v2-campaigns.json)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 10 by default, at most 50. |

Returns a list, each an object with `id` (an integer), `name?` (a string), `is_private?` (a boolean), `is_default?` (a boolean).

Paged (`page`): a walk reads each answer.

### `promoters.list`

`GET /promoters` · [docs](https://docs.firstpromoter.com/api-reference-v2/api-admin/promoters/get-available-promoters)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `q` | query | a string | no | Searches email, name or ref_id. |
| `per_page` | query | an integer | no | 25 by default for most lists. |

Returns an object with `data` (a list, each an object with `id` (an integer), `email?` (a string), `name?` (a string), `is_confirmed?` (a boolean), `joined_at?` (a string), `archived_at?` (a string)).

Paged (`page`): a walk reads the records at `data`.

### `promoters.get`

`GET /promoters/{id}` · [docs](https://docs.firstpromoter.com/api-reference-v2/api-admin/promoters/get-promoter-details)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes | The promoter's numeric id, or the value find_by names. |
| `find_by` | query | a string, one of `email`, `cust_id`, `ref_token`, `promo_code` | no | What id holds; a value not found answers 422 invalid_params, not null. |

Returns an object with `id` (an integer), `email?` (a string), `name?` (a string), `is_confirmed?` (a boolean), `joined_at?` (a string), `archived_at?` (a string), or null when it is not found.

### `referrals.list`

`GET /referrals` · [docs](https://docs.firstpromoter.com/api-reference-v2/api-admin/referrals/get-referrals)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filters[type]` | query | a string, one of `lead`, `customer` | no |  |
| `filters[state]` | query | a string, one of `subscribed`, `signup`, `active`, `cancelled`, `refunded`, `denied`, `pending`, `moved` | no |  |
| `filters[promoter_id]` | query | a string | no | Only this promoter's. |
| `per_page` | query | an integer | no | 25 by default for most lists. |

Returns a list, each an object with `id` (an integer), `state?` (a string), `entry_source?` (a string), `created_at?` (a string), `customer_since?` (a string), `is_expired?` (a boolean), `promoter_campaign?` (an object with `id?` (an integer), `campaign_id?` (an integer), `promoter_id?` (an integer)).

Paged (`page`): a walk reads each answer.

### `commissions.list`

`GET /commissions` · [docs](https://docs.firstpromoter.com/api-reference-v2/api-admin/commissions/get-all-commissions)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filters[status]` | query | a string, one of `pending`, `approved`, `denied` | no |  |
| `filters[promoter_id]` | query | an integer | no | Only this promoter's. |
| `per_page` | query | an integer | no | 25 by default for most lists. |

Returns a list, each an object with `id` (an integer), `status?` (a string), `amount?` (an integer), `unit?` (a string), `is_paid?` (a boolean), `created_at?` (a string), `promoter_campaign?` (an object with `id?` (an integer), `promoter_id?` (an integer)), `referral?` (an object with `id?` (an integer)).

Paged (`page`): a walk reads each answer.

### `payouts.list`

`GET /payouts` · [docs](https://docs.firstpromoter.com/api-reference-v2/api-admin/payouts/get-all-payouts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filters[status]` | query | a string, one of `pending`, `completed`, `failed`, `processing`, `cancelled` | no |  |
| `filters[promoter_id]` | query | an integer | no | Only this promoter's. |
| `per_page` | query | an integer | no | 25 by default for most lists. |

Returns a list, each an object with `id` (an integer), `status?` (a string), `amount?` (a number), `unit?` (a string), `period_start?` (a string), `period_end?` (a string), `paid_at?` (a string), `promoter?` (an object with `id?` (an integer)).

Paged (`page`): a walk reads each answer.

## Webhook

The `x-webhook-token` header is the secret itself.
Each delivery is deduped on the `x-event-id` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/firstpromoter` once `webhooks: { secrets: { firstpromoter: secret } }` holds the secret.
