# sevdesk

Generated from [`src/catalogue/sevdesk.ts`](../../src/catalogue/sevdesk.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://api.sevdesk.de/#section/Authentication-and-Authorization>
- Import: `import { sevdesk } from '0-integrations/catalogue/sevdesk'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://my.sevdesk.de/api/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `authorization` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiToken` | API token | the user, secret | The API token of a sevdesk administrator: 32 hexadecimal characters, valid as long as that user exists. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.contacts.list(…)`

`GET /Contact` · [docs](<https://api.sevdesk.de/#tag/Contact/operation/getContacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `depth` | query | `string` (`0`, `1`) | no | 0 lists organisations only (the default), 1 persons too. |
| `customerNumber` | query | `string` | no |  |
| `limit` | query | `integer` | no | 1 to 1000. |

Yields `{ id: string; name?: string; surename?: string; familyname?: string; customerNumber?: string; status?: string; create?: string; update?: string }`.

Paged (`offset`), read with `for await`.

### `api.contacts.get(…)`

`GET /Contact/{contactId}` · [docs](<https://api.sevdesk.de/#tag/Contact/operation/getContactById>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `contactId` | path | `integer` | yes |

Returns `{ objects: { id: string; name?: string; surename?: string; familyname?: string; customerNumber?: string; status?: string; create?: string; update?: string }[] }`.

### `api.contacts.create(…)`

`POST /Contact` · [docs](<https://api.sevdesk.de/#tag/Contact/operation/createContact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `category` | body | `{ id: integer; objectName: "Category" }` | yes | The category: 2 supplier, 3 customer, 4 partner, 28 prospect customer. |
| `name` | body | `string` | no | An organisation's name: a contact with one is an organisation. |
| `surename` | body | `string` | no | A person's first name. |
| `familyname` | body | `string` | no | A person's last name. |
| `name2` | body | `string` | no |  |
| `titel` | body | `string` | no |  |
| `academicTitle` | body | `string` | no |  |
| `customerNumber` | body | `string` | no |  |
| `status` | body | `integer` | no | 100 lead, 500 pending, 1000 active. |
| `description` | body | `string` | no |  |
| `vatNumber` | body | `string` | no |  |
| `taxNumber` | body | `string` | no |  |

Returns `{ objects: { id: string; name?: string; surename?: string; familyname?: string; customerNumber?: string; status?: string; create?: string; update?: string }[] }`.

### `api.invoices.list(…)`

`GET /Invoice` · [docs](<https://api.sevdesk.de/#tag/Invoice/operation/getInvoices>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | `integer` | no | 100 draft, 200 open or due, 1000 paid. |
| `invoiceNumber` | query | `string` | no |  |
| `startDate` | query | `integer` | no | A timestamp: dated on or after it. |
| `endDate` | query | `integer` | no | A timestamp: dated on or before it. |
| `contact[id]` | query | `integer` | no | A contact's id; contact\[objectName\] must be sent with it. |
| `contact[objectName]` | query | `string` | no | Contact, when contact\[id\] is sent. |
| `limit` | query | `integer` | no | 1 to 1000. |

Yields `{ id: string; invoiceNumber?: string; contact?: { id?: string; objectName?: string }; status?: string; invoiceDate?: string; sumGross?: string; currency?: string; update?: string }`.

Paged (`offset`), read with `for await`.

### `api.invoices.get(…)`

`GET /Invoice/{invoiceId}` · [docs](<https://api.sevdesk.de/#tag/Invoice/operation/getInvoiceById>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `invoiceId` | path | `integer` | yes |

Returns `{ objects: { id: string; invoiceNumber?: string; contact?: { id?: string; objectName?: string }; status?: string; invoiceDate?: string; sumGross?: string; currency?: string; update?: string }[] }`.

### `api.accounts.list(…)`

`GET /ReceiptGuidance/forAllAccounts` · [docs](<https://api.sevdesk.de/#tag/Voucher/operation/forAllAccounts>)

Returns `{ objects: { accountDatevId: integer; accountNumber?: string; accountName?: string; description?: string }[] }`.

### `api.vouchers.list(…)`

`GET /Voucher` · [docs](<https://api.sevdesk.de/#tag/Voucher/operation/getVouchers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `creditDebit` | query | `string` (`C`, `D`) | no | C an expense, D a revenue. |
| `status` | query | `integer` | no | 50 draft, 100 unpaid, 1000 paid. |
| `descriptionLike` | query | `string` | no |  |
| `startDate` | query | `integer` | no | A timestamp: dated on or after it. |
| `endDate` | query | `integer` | no | A timestamp: dated on or before it. |
| `contact[id]` | query | `integer` | no | A contact's id; contact\[objectName\] must be sent with it. |
| `contact[objectName]` | query | `string` | no | Contact, when contact\[id\] is sent. |
| `limit` | query | `integer` | no | 1 to 1000. |

Yields `{ id: string; description?: string; voucherDate?: string; status?: string; creditDebit?: string; sumGross?: string; supplierName?: string; update?: string }`.

Paged (`offset`), read with `for await`.

### `api.vouchers.get(…)`

`GET /Voucher/{voucherId}` · [docs](<https://api.sevdesk.de/#tag/Voucher/operation/getVoucherById>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `voucherId` | path | `integer` | yes |

Returns `{ objects: { id: string; description?: string; voucherDate?: string; status?: string; creditDebit?: string; sumGross?: string; supplierName?: string; update?: string }[] }`.

### `api.parts.list(…)`

`GET /Part` · [docs](<https://api.sevdesk.de/#tag/Part/operation/getParts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `partNumber` | query | `string` | no |  |
| `name` | query | `string` | no |  |
| `limit` | query | `integer` | no | 1 to 1000. |

Yields `{ id: integer; name?: string; partNumber?: string; priceNet?: number; taxRate?: number; status?: integer; update?: string }`.

Paged (`offset`), read with `for await`.
