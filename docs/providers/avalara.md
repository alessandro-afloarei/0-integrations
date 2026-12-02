# Avalara AvaTax

Generated from [`src/catalogue/avalara.ts`](../../src/catalogue/avalara.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `avalara`, imported from `0-integrations/catalogue/avalara`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.avalara.com/avatax/authentication-in-rest/
- Base URL: `https://{apiHost}/api/v2`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Environment | the person | `rest.avatax.com` | `rest.avatax.com`, `sandbox-rest.avatax.com` | Production, or the sandbox: each has its own account and credentials. |
| `accountId` | Account ID | the person |  |  | Your AvaTax account ID number. |
| `licenseKey` | License key | the person, secret |  |  | An account administrator generates it under Settings, Reset License Key; an account has one, and a new one revokes the old at once. The API needs AvaTax's paid services (AvaTaxPro). |

```ts
import { avalara } from '0-integrations/catalogue/avalara';

// In integrations({ ... }):
entries: [avalara],

// The person's form posts { secret: { licenseKey }, values: { apiHost, accountId } } to https://app.example.com/api/integrations/connect/avalara.
const api = await app.open(avalara, connectionId, owner);
const answer = await api?.companies.list();
```

## Operations

A key ending in `?` may be missing or null.

### `companies.list`

`GET /companies` · [docs](https://developer.avalara.com/products/avatax/api.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `$filter` | query | a string | no | A filter statement (Filtering in REST). |
| `$top` | query | an integer | no | Records a page: 1,000 at most. |
| `$orderBy` | query | a string | no | e.g. id ASC. |

Returns an object with `value` (a list, each an object with `id` (an integer), `companyCode?` (a string), `name?` (a string)).

Paged (`offset`): a walk reads the records at `value`.

### `customers.list`

`GET /companies/{companyId}/customers` · [docs](https://developer.avalara.com/products/avatax/api.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `companyId` | path | an integer | yes | The AvaTax company's ID number: an id from companies.list. |
| `$filter` | query | a string | no | A filter statement (Filtering in REST). |
| `$top` | query | an integer | no | Records a page: 1,000 at most. |
| `$orderBy` | query | a string | no | e.g. id ASC. |

Returns an object with `value` (a list, each an object with `id` (an integer), `companyId?` (an integer), `customerCode?` (a string), `name?` (a string), `emailAddress?` (a string), `country?` (a string), `region?` (a string), `modifiedDate?` (a string)).

Paged (`offset`): a walk reads the records at `value`.

### `customers.get`

`GET /companies/{companyId}/customers/{customerCode}` · [docs](https://developer.avalara.com/products/avatax/api.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `companyId` | path | an integer | yes | The AvaTax company's ID number: an id from companies.list. |
| `customerCode` | path | a string | yes |  |

Returns an object with `id` (an integer), `companyId?` (an integer), `customerCode?` (a string), `name?` (a string), `emailAddress?` (a string), `country?` (a string), `region?` (a string), `modifiedDate?` (a string).

### `transactions.list`

`GET /companies/{companyCode}/transactions` · [docs](https://developer.avalara.com/products/avatax/api.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `companyCode` | path | a string | yes | A companyCode from companies.list; replace / with _-ava2f-_, + with _-ava2b-_, ? with _-ava3f-_, % with _-ava25-_, # with _-ava23-_. |
| `$filter` | query | a string | no | A filter statement; without a date criterion, only the past 30 days. |
| `$top` | query | an integer | no | Records a page: 1,000 at most. |
| `$orderBy` | query | a string | no | e.g. id ASC. |

Returns an object with `value` (a list, each an object with `id` (an integer), `code?` (a string), `companyId?` (an integer), `date?` (a string), `status?` (a string), `type?` (a string), `customerCode?` (a string), `currencyCode?` (a string)).

Paged (`offset`): a walk reads the records at `value`.

### `transactions.get`

`GET /companies/{companyCode}/transactions/{transactionCode}` · [docs](https://developer.avalara.com/products/avatax/api.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `companyCode` | path | a string | yes | A companyCode from companies.list; replace / with _-ava2f-_, + with _-ava2b-_, ? with _-ava3f-_, % with _-ava25-_, # with _-ava23-_. |
| `transactionCode` | path | a string | yes | Replace / with _-ava2f-_, + with _-ava2b-_, ? with _-ava3f-_, % with _-ava25-_, # with _-ava23-_. |
| `documentType` | query | a string | no | Which one, where several share the code (SalesInvoices by default). |

Returns an object with `id` (an integer), `code?` (a string), `companyId?` (an integer), `date?` (a string), `status?` (a string), `type?` (a string), `customerCode?` (a string), `currencyCode?` (a string).

### `items.list`

`GET /companies/{companyId}/items` · [docs](https://developer.avalara.com/products/avatax/api.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `companyId` | path | an integer | yes | The AvaTax company's ID number: an id from companies.list. |
| `$filter` | query | a string | no | A filter statement (Filtering in REST). |
| `$top` | query | an integer | no | Records a page: 1,000 at most. |
| `$orderBy` | query | a string | no | e.g. id ASC. |

Returns an object with `value` (a list, each an object with `id` (an integer), `companyId?` (an integer), `itemCode?` (a string), `taxCode?` (a string), `description?` (a string), `itemGroup?` (a string), `category?` (a string), `modifiedDate?` (a string)).

Paged (`offset`): a walk reads the records at `value`.

### `taxCodes.list`

`GET /definitions/taxcodes` · [docs](https://developer.avalara.com/products/avatax/api.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `$filter` | query | a string | no | A filter statement (Filtering in REST). |
| `$top` | query | an integer | no | Records a page: 1,000 at most. |
| `$orderBy` | query | a string | no | e.g. id ASC. |

Returns an object with `value` (a list, each an object with `id` (an integer), `taxCode?` (a string), `taxCodeTypeId?` (a string), `description?` (a string), `parentTaxCode?` (a string), `isActive?` (a boolean)).

Paged (`offset`): a walk reads the records at `value`.
