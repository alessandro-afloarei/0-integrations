# PartnerStack

Generated from [`src/catalogue/partnerstack.ts`](../../src/catalogue/partnerstack.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `partnerstack`, imported from `0-integrations/catalogue/partnerstack`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.partnerstack.com/reference/auth
- Base URL: `https://api.partnerstack.com/api`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `publicKey` | Public key | the person |  |  | Under Settings, Integrations, PartnerStack API Keys in your Vendor dashboard. Production keys reach your live program; customers created with test keys are marked as test. |
| `secretKey` | Secret key | the person, secret |  |  | For your own PartnerStack account: PartnerStack's agreement has you not permit access to its platform to anyone else, and PartnerStack publishes no sign-in for an app other vendors use (its reference names OAuth 2 scopes, but no page gives the flow). The secret key beside your public key. PartnerStack says the keys can perform many actions in your instance, and offers no read-only key: besides reading your groups, partnerships (with each partner's name, email and address), partner teams (with their members), customers (with their names and emails), rewards, transactions, deals, leads, applications and reports, they create, update and archive partnerships, invite or add partner team members, create, update and delete customers, create rewards, create and delete transactions, record and archive actions (archiving their rewards), create, update, convert and archive deals and leads and assign partnerships to deals, create and decide partner applications, manage products, product books, tiers and webhooks, and export reports. |

```ts
import { partnerstack } from '0-integrations/catalogue/partnerstack';

// In integrations({ ... }):
entries: [partnerstack],

// The person's form posts { secret: { secretKey }, values: { publicKey } } to https://app.example.com/api/integrations/connect/partnerstack.
const api = await app.open(partnerstack, connectionId, owner);
const answer = await api?.groups.list();
```

## Operations

A key ending in `?` may be missing or null.

### `groups.list`

`GET /v2/groups` · [docs](https://docs.partnerstack.com/reference/get_v2-groups)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 1 to 250, 10 by default. |

Returns an object with `data` (an object with `items` (a list, each an object with `key` (a string), `name?` (a string), `slug?` (a string), `default?` (a boolean), `archived?` (a boolean), `created_at?` (an integer), `updated_at?` (an integer))).

Paged (`last`): a walk reads the records at `data.items`.

### `partnerships.list`

`GET /v2/partnerships` · [docs](https://docs.partnerstack.com/reference/get_v2-partnerships-2)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no | The partnership of the partner with this email. |
| `group` | query | a string | no | A group's name, with spaces and special characters removed. |
| `approved_status` | query | a string, one of `approved`, `pending`, `declined` | no |  |
| `include_archived` | query | a boolean | no |  |
| `limit` | query | an integer | no | 1 to 250, 10 by default. |

Returns an object with `data` (an object with `items` (a list, each an object with `key` (a string), `partner_key?` (a string), `first_name?` (a string), `last_name?` (a string), `email?` (a string), `approved_status?` (a string), `created_at?` (an integer), `updated_at?` (an integer))).

Paged (`last`): a walk reads the records at `data.items`.

### `partnerships.get`

`GET /v2/partnerships/{unique_identifier}` · [docs](https://docs.partnerstack.com/reference/get_v2-partnerships-unique-identifier)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `unique_identifier` | path | a string | yes | The partner's partner_key, the partnership's key, or the partner's email. |

Returns an object with `data` (an object with `key` (a string), `partner_key?` (a string), `first_name?` (a string), `last_name?` (a string), `email?` (a string), `approved_status?` (a string), `created_at?` (an integer), `updated_at?` (an integer)), or null when it is not found.

### `customers.list`

`GET /v2/customers` · [docs](https://docs.partnerstack.com/reference/get_v2-customers-2)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `partner_key` | query | a string | no | Only this partner's (or give partnership_key). |
| `partnership_key` | query | a string | no | Only this partnership's. |
| `group` | query | a string | no | A group's name, with spaces and special characters removed. |
| `limit` | query | an integer | no | 1 to 250, 10 by default. |

Returns an object with `data` (an object with `items` (a list, each an object with `key` (a string), `partner_key?` (a string), `partnership_key?` (a string), `source_type?` (a string), `test?` (a boolean), `created_at?` (an integer), `updated_at?` (an integer))).

Paged (`last`): a walk reads the records at `data.items`.

### `rewards.list`

`GET /v2/rewards` · [docs](https://docs.partnerstack.com/reference/get_v2-rewards-2)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `partnership_key` | query | a string | no | Only this partnership's. |
| `customer_key` | query | a string | no | Only this customer's: PartnerStack's own key (cus_…). |
| `group_key` | query | a string | no | Only this group's. |
| `status` | query | a string | no | hold, pending, approved, declined or paid. |
| `limit` | query | an integer | no | 1 to 250, 10 by default. |

Returns an object with `data` (an object with `items` (a list, each an object with `key` (a string), `amount?` (an integer), `currency?` (a string), `reward_status?` (a string), `created_at?` (an integer), `updated_at?` (an integer), `customer?` (an object with `key?` (a string)), `partnership?` (an object with `key?` (a string)))).

Paged (`last`): a walk reads the records at `data.items`.
