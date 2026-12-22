# PartnerStack

Generated from [`src/catalogue/partnerstack.ts`](../../src/catalogue/partnerstack.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.partnerstack.com/reference/auth>
- Import: `import { partnerstack } from '0-integrations/catalogue/partnerstack'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.partnerstack.com/api`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{publicKey}` and password `{secretKey}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `publicKey` | Public key | the user | Under Settings, Integrations, PartnerStack API Keys in your Vendor dashboard. Production keys reach your live program; customers created with test keys are marked as test. |
| `secretKey` | Secret key | the user, secret | For your own PartnerStack account: PartnerStack's agreement has you not permit access to its platform to anyone else, and PartnerStack publishes no sign-in for an app other vendors use (its reference names OAuth 2 scopes, but no page gives the flow). The secret key beside your public key. PartnerStack says the keys can perform many actions in your instance, and offers no read-only key: besides reading your groups, partnerships (with each partner's name, email and address), partner teams (with their members), customers (with their names and emails), rewards, transactions, deals, leads, applications and reports, they create, update and archive partnerships, invite or add partner team members, create, update and delete customers, create rewards, create and delete transactions, record and archive actions (archiving their rewards), create, update, convert and archive deals and leads and assign partnerships to deals, create and decide partner applications, manage products, product books, tiers and webhooks, and export reports. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.groups.list(…)`

`GET /v2/groups` · [docs](<https://docs.partnerstack.com/reference/get_v2-groups>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 1 to 250, 10 by default. |

Yields `{ key: string; name?: string; slug?: string; default?: boolean; archived?: boolean; created_at?: integer; updated_at?: integer }`.

Paged (`last`), read with `for await`.

### `api.partnerships.list(…)`

`GET /v2/partnerships` · [docs](<https://docs.partnerstack.com/reference/get_v2-partnerships-2>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | `string` | no | The partnership of the partner with this email. |
| `group` | query | `string` | no | A group's name, with spaces and special characters removed. |
| `approved_status` | query | `string` (`approved`, `pending`, `declined`) | no |  |
| `include_archived` | query | `boolean` | no |  |
| `limit` | query | `integer` | no | 1 to 250, 10 by default. |

Yields `{ key: string; partner_key?: string; first_name?: string; last_name?: string; email?: string; approved_status?: string; created_at?: integer; updated_at?: integer }`.

Paged (`last`), read with `for await`.

### `api.partnerships.get(…)`

`GET /v2/partnerships/{unique_identifier}` · [docs](<https://docs.partnerstack.com/reference/get_v2-partnerships-unique-identifier>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `unique_identifier` | path | `string` | yes | The partner's partner\_key, the partnership's key, or the partner's email. |

Returns `{ data: { key: string; partner_key?: string; first_name?: string; last_name?: string; email?: string; approved_status?: string; created_at?: integer; updated_at?: integer } }` (or `null` on 404).

### `api.customers.list(…)`

`GET /v2/customers` · [docs](<https://docs.partnerstack.com/reference/get_v2-customers-2>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `partner_key` | query | `string` | no | Only this partner's (or give partnership\_key). |
| `partnership_key` | query | `string` | no | Only this partnership's. |
| `group` | query | `string` | no | A group's name, with spaces and special characters removed. |
| `limit` | query | `integer` | no | 1 to 250, 10 by default. |

Yields `{ key: string; partner_key?: string; partnership_key?: string; source_type?: string; test?: boolean; created_at?: integer; updated_at?: integer }`.

Paged (`last`), read with `for await`.

### `api.rewards.list(…)`

`GET /v2/rewards` · [docs](<https://docs.partnerstack.com/reference/get_v2-rewards-2>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `partnership_key` | query | `string` | no | Only this partnership's. |
| `customer_key` | query | `string` | no | Only this customer's: PartnerStack's own key (cus\_…). |
| `group_key` | query | `string` | no | Only this group's. |
| `status` | query | `string` | no | hold, pending, approved, declined or paid. |
| `limit` | query | `integer` | no | 1 to 250, 10 by default. |

Yields `{ key: string; amount?: integer; currency?: string; reward_status?: string; created_at?: integer; updated_at?: integer; customer?: { key?: string }; partnership?: { key?: string } }`.

Paged (`last`), read with `for await`.
