# sevdesk

Generated from [`src/catalogue/sevdesk.ts`](../../src/catalogue/sevdesk.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `sevdesk`, imported from `0-integrations/catalogue/sevdesk`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://api.sevdesk.de/#section/Authentication-and-Authorization
- Base URL: `https://my.sevdesk.de/api/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API token | the person, secret |  |  | The API token of a sevdesk administrator: 32 hexadecimal characters, valid as long as that user exists. |

```ts
import { sevdesk } from '0-integrations/catalogue/sevdesk';

// In integrations({ ... }):
entries: [sevdesk],

// The person's form posts { secret: { apiToken } } to https://app.example.com/api/integrations/connect/sevdesk.
const api = await app.open(sevdesk, connectionId, owner);
const answer = await api?.contacts.list();
```

## Operations

A key ending in `?` may be missing or null.

### `contacts.list`

`GET /Contact` · [docs](https://api.sevdesk.de/#tag/Contact/operation/getContacts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `depth` | query | a string, one of `0`, `1` | no | 0 lists organisations only (the default), 1 persons too. |
| `customerNumber` | query | a string | no |  |
| `limit` | query | an integer | no | 1 to 1000. |

Returns an object with `objects` (a list, each an object with `id` (a string), `name?` (a string), `surename?` (a string), `familyname?` (a string), `customerNumber?` (a string), `status?` (a string), `create?` (a string), `update?` (a string)).

Paged (`offset`): a walk reads the records at `objects`.

### `contacts.get`

`GET /Contact/{contactId}` · [docs](https://api.sevdesk.de/#tag/Contact/operation/getContactById)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contactId` | path | an integer | yes |  |

Returns an object with `objects` (a list, each an object with `id` (a string), `name?` (a string), `surename?` (a string), `familyname?` (a string), `customerNumber?` (a string), `status?` (a string), `create?` (a string), `update?` (a string)).

### `contacts.create`

`POST /Contact` · [docs](https://api.sevdesk.de/#tag/Contact/operation/createContact)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `category` | body | an object with `id` (an integer), `objectName` (`Category`) | yes | The category: 2 supplier, 3 customer, 4 partner, 28 prospect customer. |
| `name` | body | a string | no | An organisation's name: a contact with one is an organisation. |
| `surename` | body | a string | no | A person's first name. |
| `familyname` | body | a string | no | A person's last name. |
| `name2` | body | a string | no |  |
| `titel` | body | a string | no |  |
| `academicTitle` | body | a string | no |  |
| `customerNumber` | body | a string | no |  |
| `status` | body | an integer | no | 100 lead, 500 pending, 1000 active. |
| `description` | body | a string | no |  |
| `vatNumber` | body | a string | no |  |
| `taxNumber` | body | a string | no |  |

Returns an object with `objects` (a list, each an object with `id` (a string), `name?` (a string), `surename?` (a string), `familyname?` (a string), `customerNumber?` (a string), `status?` (a string), `create?` (a string), `update?` (a string)).

### `invoices.list`

`GET /Invoice` · [docs](https://api.sevdesk.de/#tag/Invoice/operation/getInvoices)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | an integer | no | 100 draft, 200 open or due, 1000 paid. |
| `invoiceNumber` | query | a string | no |  |
| `startDate` | query | an integer | no | A timestamp: dated on or after it. |
| `endDate` | query | an integer | no | A timestamp: dated on or before it. |
| `contact[id]` | query | an integer | no | A contact's id; contact[objectName] must be sent with it. |
| `contact[objectName]` | query | a string | no | Contact, when contact[id] is sent. |
| `limit` | query | an integer | no | 1 to 1000. |

Returns an object with `objects` (a list, each an object with `id` (a string), `invoiceNumber?` (a string), `contact?` (an object with `id?` (a string), `objectName?` (a string)), `status?` (a string), `invoiceDate?` (a string), `sumGross?` (a string), `currency?` (a string), `update?` (a string)).

Paged (`offset`): a walk reads the records at `objects`.

### `invoices.get`

`GET /Invoice/{invoiceId}` · [docs](https://api.sevdesk.de/#tag/Invoice/operation/getInvoiceById)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `invoiceId` | path | an integer | yes |  |

Returns an object with `objects` (a list, each an object with `id` (a string), `invoiceNumber?` (a string), `contact?` (an object with `id?` (a string), `objectName?` (a string)), `status?` (a string), `invoiceDate?` (a string), `sumGross?` (a string), `currency?` (a string), `update?` (a string)).

### `accounts.list`

`GET /ReceiptGuidance/forAllAccounts` · [docs](https://api.sevdesk.de/#tag/Voucher/operation/forAllAccounts)

Returns an object with `objects` (a list, each an object with `accountDatevId` (an integer), `accountNumber?` (a string), `accountName?` (a string), `description?` (a string)).

### `vouchers.list`

`GET /Voucher` · [docs](https://api.sevdesk.de/#tag/Voucher/operation/getVouchers)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `creditDebit` | query | a string, one of `C`, `D` | no | C an expense, D a revenue. |
| `status` | query | an integer | no | 50 draft, 100 unpaid, 1000 paid. |
| `descriptionLike` | query | a string | no |  |
| `startDate` | query | an integer | no | A timestamp: dated on or after it. |
| `endDate` | query | an integer | no | A timestamp: dated on or before it. |
| `contact[id]` | query | an integer | no | A contact's id; contact[objectName] must be sent with it. |
| `contact[objectName]` | query | a string | no | Contact, when contact[id] is sent. |
| `limit` | query | an integer | no | 1 to 1000. |

Returns an object with `objects` (a list, each an object with `id` (a string), `description?` (a string), `voucherDate?` (a string), `status?` (a string), `creditDebit?` (a string), `sumGross?` (a string), `supplierName?` (a string), `update?` (a string)).

Paged (`offset`): a walk reads the records at `objects`.

### `vouchers.get`

`GET /Voucher/{voucherId}` · [docs](https://api.sevdesk.de/#tag/Voucher/operation/getVoucherById)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `voucherId` | path | an integer | yes |  |

Returns an object with `objects` (a list, each an object with `id` (a string), `description?` (a string), `voucherDate?` (a string), `status?` (a string), `creditDebit?` (a string), `sumGross?` (a string), `supplierName?` (a string), `update?` (a string)).

### `parts.list`

`GET /Part` · [docs](https://api.sevdesk.de/#tag/Part/operation/getParts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `partNumber` | query | a string | no |  |
| `name` | query | a string | no |  |
| `limit` | query | an integer | no | 1 to 1000. |

Returns an object with `objects` (a list, each an object with `id` (an integer), `name?` (a string), `partNumber?` (a string), `priceNet?` (a number), `taxRate?` (a number), `status?` (an integer), `update?` (a string)).

Paged (`offset`): a walk reads the records at `objects`.
