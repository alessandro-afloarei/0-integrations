# EasyPost

Generated from [`src/catalogue/easypost.ts`](../../src/catalogue/easypost.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `easypost`, imported from `0-integrations/catalogue/easypost`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.easypost.com/docs/authentication
- Base URL: `https://api.easypost.com/v2`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | Production API key | the person, secret |  |  | For your own EasyPost account: EasyPost's agreement does not let a customer permit third parties to use its services. A Production API key from the Dashboard's API Keys page, which opens once the account has a Wallet and a ship-from address (a Test key cannot sign in: the Users API takes Production keys only). It allows full account access: it can also buy labels and insurance, request refunds, schedule pickups, create trackers (billed past one per label purchased), add funds to the wallet from its payment method, add and delete payment methods, change the wallet's recharge settings, add, change and delete carrier accounts and webhooks, and create child users and their keys. |

```ts
import { easypost } from '0-integrations/catalogue/easypost';

// In integrations({ ... }):
entries: [easypost],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/easypost.
const api = await app.open(easypost, connectionId, owner);
const answer = await api?.shipments.list();
```

## Operations

A key ending in `?` may be missing or null.

### `shipments.list`

`GET /shipments` · [docs](https://docs.easypost.com/docs/shipments#retrieve-all-shipments)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `start_datetime` | query | a string | no | Created after this time; 1 month ago by default. |
| `end_datetime` | query | a string | no | Created before this time; the end of today by default. |
| `purchased` | query | a boolean | no | Purchased shipments only; true by default. |
| `page_size` | query | an integer | no | 20 by default, at most 100. |

Returns an object with `shipments` (a list, each an object with `id` (a string), `status?` (a string), `mode?` (a string), `tracking_code?` (a string), `is_return?` (a boolean), `refund_status?` (a string), `created_at?` (a string), `updated_at?` (a string)).

Paged (`last`): a walk reads the records at `shipments`.

### `shipments.get`

`GET /shipments/{id}` · [docs](https://docs.easypost.com/docs/shipments#retrieve-a-shipment)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes | The shipment's id (shp_…) or its reference. |

Returns an object with `id` (a string), `status?` (a string), `mode?` (a string), `tracking_code?` (a string), `is_return?` (a boolean), `refund_status?` (a string), `created_at?` (a string), `updated_at?` (a string).

### `carrierAccounts.list`

`GET /carrier_accounts` · [docs](https://docs.easypost.com/docs/carrier-accounts#retrieve-all-carrieraccounts)

Returns a list, each an object with `id` (a string), `type?` (a string), `readable?` (a string), `description?` (a string), `reference?` (a string), `billing_type?` (a string), `created_at?` (a string), `updated_at?` (a string).

## Webhook

HTTP Basic: `authorization` holds the secret, `user:password`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/easypost` once `webhooks: { secrets: { easypost: secret } }` holds the secret.
