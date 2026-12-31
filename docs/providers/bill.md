# BILL

Generated from [`src/catalogue/bill.ts`](../../src/catalogue/bill.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.bill.com/docs/token-based-sign-in>
- Import: `import { bill } from '0-integrations/catalogue/bill'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://gateway.prod.bill.com/connect`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `appKeys.bill` holds the app key.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Token

Credentials are posted to `https://gateway.prod.bill.com/connect/v3/login` for a short-lived token, sent in the `sessionid` header and renewed on expiry or 401; nothing is revoked.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `syncTokenName` | Sync token name | the user | The name you gave the sync token in BILL, under Settings \> Sync \& Integrations \> Tokens. |
| `syncToken` | Sync token | the user, secret | The AP \& AR sync token from the same page. It creates, changes and archives customers, vendors, invoices, recurring invoices, credit memos, bills, recurring bills, vendor credits and classifications, adds customer contacts (who can then sign in to BILL), gets an invoice's payment link for a customer to pay, records payments made outside BILL, reads payments and users, uploads documents, manages webhooks and invites customers and vendors already in the BILL network. It cannot pay a bill, charge a customer, send or mail an invoice, or approve a bill. |
| `organizationId` | Organization ID | the user | Shown at the bottom of Settings \> Sync \& Integrations \> Manage Developer Keys in BILL. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.customers.list(…)`

`GET /v3/customers` · [docs](<https://developer.bill.com/reference/listcustomers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `max` | query | `integer` | no | Results a page: 20 by default, at most 100. |
| `filters` | query, first page only | `string` | no | `{field}:{op}:{value}`, several joined by commas (`updatedTime:gte:"2026-09-01"`); `op` is eq, ne, gt, gte, lt, lte, in, nin or sw. `name:fz:<words>` matches names loosely and does not page. |
| `sort` | query, first page only | `string` | no | `{field}:{asc\|desc}`, several joined by commas, applied in order; ascending by default. |

Yields `{ id: string; name: string; email: string; companyName?: string; archived?: boolean; invoiceCurrency?: string; createdTime?: string; updatedTime?: string }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `filters`, sent as `updatedTime:gte:"{since}"`.

### `api.customers.get(…)`

`GET /v3/customers/{customerId}` · [docs](<https://developer.bill.com/reference/getcustomer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customerId` | path | `string` | yes | The customer's id, beginning with `0cu`. |

Returns `{ id: string; name: string; email: string; companyName?: string; archived?: boolean; invoiceCurrency?: string; createdTime?: string; updatedTime?: string }`.

### `api.invoices.list(…)`

`GET /v3/invoices` · [docs](<https://developer.bill.com/reference/listinvoices>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `max` | query | `integer` | no | Results a page: 20 by default, at most 100. |
| `filters` | query, first page only | `string` | no | `{field}:{op}:{value}`, several joined by commas (`updatedTime:gte:"2026-09-01"`); `op` is eq, ne, gt, gte, lt, lte, in, nin or sw. |
| `sort` | query, first page only | `string` | no | `{field}:{asc\|desc}`, several joined by commas, applied in order; ascending by default. |

Yields `{ id: string; invoiceNumber?: string; invoiceDate?: string; dueDate?: string; customerId?: string; totalAmount?: number; dueAmount?: number; status?: string }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `filters`, sent as `updatedTime:gte:"{since}"`.

### `api.invoices.get(…)`

`GET /v3/invoices/{invoiceId}` · [docs](<https://developer.bill.com/reference/getinvoice>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `invoiceId` | path | `string` | yes | The invoice's id, beginning with `00e`. |

Returns `{ id: string; invoiceNumber?: string; invoiceDate?: string; dueDate?: string; customerId?: string; totalAmount?: number; dueAmount?: number; status?: string }`.

### `api.chartOfAccounts.list(…)`

`GET /v3/classifications/chart-of-accounts` · [docs](<https://developer.bill.com/reference/listclassificationchartofaccounts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `max` | query | `integer` | no | Results a page: 20 by default, at most 100. |
| `filters` | query, first page only | `string` | no | `{field}:{op}:{value}`, several joined by commas (`updatedTime:gte:"2026-09-01"`); `op` is eq, ne, gt, gte, lt, lte, in, nin or sw. |
| `sort` | query, first page only | `string` | no | `{field}:{asc\|desc}`, several joined by commas, applied in order; ascending by default. |

Yields `{ id: string; name?: string; archived?: boolean; parentId?: string; updatedTime?: string }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `filters`, sent as `updatedTime:gte:"{since}"`.

### `api.bills.list(…)`

`GET /v3/bills` · [docs](<https://developer.bill.com/reference/listbills>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `max` | query | `integer` | no | Results a page: 20 by default, at most 100. |
| `filters` | query, first page only | `string` | no | `{field}:{op}:{value}`, several joined by commas (`updatedTime:gte:"2026-09-01"`); `op` is eq, ne, gt, gte, lt, lte, in, nin or sw. |
| `sort` | query, first page only | `string` | no | `{field}:{asc\|desc}`, several joined by commas, applied in order; ascending by default. |

Yields `{ id: string; archived: boolean; vendorId: string; vendorName: string; amount?: number; dueAmount?: number; dueDate?: string; paymentStatus?: string }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `filters`, sent as `updatedTime:gte:"{since}"`.

### `api.bills.get(…)`

`GET /v3/bills/{billId}` · [docs](<https://developer.bill.com/reference/getbill>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `billId` | path | `string` | yes | The bill's id, beginning with `00n`. |

Returns `{ id: string; archived: boolean; vendorId: string; vendorName: string; amount?: number; dueAmount?: number; dueDate?: string; paymentStatus?: string }`.

### `api.items.list(…)`

`GET /v3/classifications/items` · [docs](<https://developer.bill.com/reference/listclassificationitems>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `max` | query | `integer` | no | Results a page: 20 by default, at most 100. |
| `filters` | query, first page only | `string` | no | `{field}:{op}:{value}`, several joined by commas (`updatedTime:gte:"2026-09-01"`); `op` is eq, ne, gt, gte, lt, lte, in, nin or sw. |
| `sort` | query, first page only | `string` | no | `{field}:{asc\|desc}`, several joined by commas, applied in order; ascending by default. |

Yields `{ id: string; name?: string; type?: string; price?: number; archived?: boolean; updatedTime?: string }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `filters`, sent as `updatedTime:gte:"{since}"`.
