# BILL

Generated from [`src/catalogue/bill.ts`](../../src/catalogue/bill.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `bill`, imported from `0-integrations/catalogue/bill`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.bill.com/docs/token-based-sign-in
- Base URL: `https://gateway.prod.bill.com/connect`

## Sign-in

### Token

What the person enters is posted to `https://gateway.prod.bill.com/connect/v3/login` for a short-lived token, asked again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `syncTokenName` | Sync token name | the person |  |  | The name you gave the sync token in BILL, under Settings > Sync & Integrations > Tokens. |
| `syncToken` | Sync token | the person, secret |  |  | The AP & AR sync token from the same page. It creates, changes and archives customers, vendors, invoices, recurring invoices, credit memos, bills, recurring bills, vendor credits and classifications, adds customer contacts (who can then sign in to BILL), gets an invoice's payment link for a customer to pay, records payments made outside BILL, reads payments and users, uploads documents, manages webhooks and invites customers and vendors already in the BILL network. It cannot pay a bill, charge a customer, send or mail an invoice, or approve a bill. |
| `organizationId` | Organization ID | the person |  |  | Shown at the bottom of Settings > Sync & Integrations > Manage Developer Keys in BILL. |

```ts
import { bill } from '0-integrations/catalogue/bill';

// In integrations({ ... }):
entries: [bill],
appKeys: { bill: appKey },

// The person's form posts { secret: { syncToken }, values: { syncTokenName, organizationId } } to https://app.example.com/api/integrations/connect/bill.
const api = await app.open(bill, connectionId, owner);
const answer = await api?.customers.list();
```

## Operations

A key ending in `?` may be missing or null.

### `customers.list`

`GET /v3/customers` · [docs](https://developer.bill.com/reference/listcustomers)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `max` | query | an integer | no | Results a page: 20 by default, at most 100. |
| `filters` | query | a string | no | `{field}:{op}:{value}`, several joined by commas (`updatedTime:gte:"2026-09-01"`); `op` is eq, ne, gt, gte, lt, lte, in, nin or sw. `name:fz:<words>` matches names loosely and does not page. |
| `sort` | query | a string | no | `{field}:{asc\|desc}`, several joined by commas, applied in order; ascending by default. |

Returns an object with `results` (a list, each an object with `id` (a string), `name` (a string), `email` (a string), `companyName?` (a string), `archived?` (a boolean), `invoiceCurrency?` (a string), `createdTime?` (a string), `updatedTime?` (a string)).

Paged (`cursor`): a walk reads the records at `results`.

### `customers.get`

`GET /v3/customers/{customerId}` · [docs](https://developer.bill.com/reference/getcustomer)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customerId` | path | a string | yes | The customer's id, beginning with `0cu`. |

Returns an object with `id` (a string), `name` (a string), `email` (a string), `companyName?` (a string), `archived?` (a boolean), `invoiceCurrency?` (a string), `createdTime?` (a string), `updatedTime?` (a string).

### `invoices.list`

`GET /v3/invoices` · [docs](https://developer.bill.com/reference/listinvoices)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `max` | query | an integer | no | Results a page: 20 by default, at most 100. |
| `filters` | query | a string | no | `{field}:{op}:{value}`, several joined by commas (`updatedTime:gte:"2026-09-01"`); `op` is eq, ne, gt, gte, lt, lte, in, nin or sw. |
| `sort` | query | a string | no | `{field}:{asc\|desc}`, several joined by commas, applied in order; ascending by default. |

Returns an object with `results` (a list, each an object with `id` (a string), `invoiceNumber?` (a string), `invoiceDate?` (a string), `dueDate?` (a string), `customerId?` (a string), `totalAmount?` (a number), `dueAmount?` (a number), `status?` (a string)).

Paged (`cursor`): a walk reads the records at `results`.

### `invoices.get`

`GET /v3/invoices/{invoiceId}` · [docs](https://developer.bill.com/reference/getinvoice)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `invoiceId` | path | a string | yes | The invoice's id, beginning with `00e`. |

Returns an object with `id` (a string), `invoiceNumber?` (a string), `invoiceDate?` (a string), `dueDate?` (a string), `customerId?` (a string), `totalAmount?` (a number), `dueAmount?` (a number), `status?` (a string).

### `chartOfAccounts.list`

`GET /v3/classifications/chart-of-accounts` · [docs](https://developer.bill.com/reference/listclassificationchartofaccounts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `max` | query | an integer | no | Results a page: 20 by default, at most 100. |
| `filters` | query | a string | no | `{field}:{op}:{value}`, several joined by commas (`updatedTime:gte:"2026-09-01"`); `op` is eq, ne, gt, gte, lt, lte, in, nin or sw. |
| `sort` | query | a string | no | `{field}:{asc\|desc}`, several joined by commas, applied in order; ascending by default. |

Returns an object with `results` (a list, each an object with `id` (a string), `name?` (a string), `archived?` (a boolean), `parentId?` (a string), `updatedTime?` (a string)).

Paged (`cursor`): a walk reads the records at `results`.

### `bills.list`

`GET /v3/bills` · [docs](https://developer.bill.com/reference/listbills)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `max` | query | an integer | no | Results a page: 20 by default, at most 100. |
| `filters` | query | a string | no | `{field}:{op}:{value}`, several joined by commas (`updatedTime:gte:"2026-09-01"`); `op` is eq, ne, gt, gte, lt, lte, in, nin or sw. |
| `sort` | query | a string | no | `{field}:{asc\|desc}`, several joined by commas, applied in order; ascending by default. |

Returns an object with `results` (a list, each an object with `id` (a string), `archived` (a boolean), `vendorId` (a string), `vendorName` (a string), `amount?` (a number), `dueAmount?` (a number), `dueDate?` (a string), `paymentStatus?` (a string)).

Paged (`cursor`): a walk reads the records at `results`.

### `bills.get`

`GET /v3/bills/{billId}` · [docs](https://developer.bill.com/reference/getbill)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `billId` | path | a string | yes | The bill's id, beginning with `00n`. |

Returns an object with `id` (a string), `archived` (a boolean), `vendorId` (a string), `vendorName` (a string), `amount?` (a number), `dueAmount?` (a number), `dueDate?` (a string), `paymentStatus?` (a string).

### `items.list`

`GET /v3/classifications/items` · [docs](https://developer.bill.com/reference/listclassificationitems)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `max` | query | an integer | no | Results a page: 20 by default, at most 100. |
| `filters` | query | a string | no | `{field}:{op}:{value}`, several joined by commas (`updatedTime:gte:"2026-09-01"`); `op` is eq, ne, gt, gte, lt, lte, in, nin or sw. |
| `sort` | query | a string | no | `{field}:{asc\|desc}`, several joined by commas, applied in order; ascending by default. |

Returns an object with `results` (a list, each an object with `id` (a string), `name?` (a string), `type?` (a string), `price?` (a number), `archived?` (a boolean), `updatedTime?` (a string)).

Paged (`cursor`): a walk reads the records at `results`.
