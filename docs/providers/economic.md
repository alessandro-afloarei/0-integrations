# Visma e-conomic

Generated from [`src/catalogue/economic.ts`](../../src/catalogue/economic.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `economic`, imported from `0-integrations/catalogue/economic`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://restdocs.e-conomic.com/
- Base URL: `https://restapi.e-conomic.com`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `agreementGrantToken` | Agreement grant token | the person, secret |  |  | The token e-conomic shows once an accounting user approves this app from its installation link; that user needs the permissions of the role this app was made with. The role decides what the token reaches: only an app made with the Superuser or Sales role can connect, since the Bookkeeping and Project employee roles cannot read the company details the connection checks. Customers and booked invoices need Superuser or Sales, accounts Superuser or Bookkeeping: only Superuser reaches all three. |

```ts
import { economic } from '0-integrations/catalogue/economic';

// In integrations({ ... }):
entries: [economic],
appKeys: { economic: appKey },

// The person's form posts { secret: { agreementGrantToken } } to https://app.example.com/api/integrations/connect/economic.
const api = await app.open(economic, connectionId, owner);
const answer = await api?.accounts.get({ accountNumber: … });
```

## Operations

A key ending in `?` may be missing or null.

### `accounts.get`

`GET /accounts/{accountNumber}` · [docs](https://restdocs.e-conomic.com/#accounts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `accountNumber` | path | an integer | yes |  |

Returns an object with `accountNumber?` (an integer), `name?` (a string), `accountType?` (a string), `balance?` (a number), `barred?` (a boolean), or null when it is not found.

### `customers.get`

`GET /customers/{customerNumber}` · [docs](https://restdocs.e-conomic.com/#get-customers-customernumber)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customerNumber` | path | an integer | yes |  |

Returns an object with `customerNumber` (an integer), `name` (a string), `email?` (a string), `currency` (a string), `barred?` (a boolean), `lastUpdated?` (a string), or null when it is not found.

### `invoices.get`

`GET /invoices/booked/{bookedInvoiceNumber}` · [docs](https://restdocs.e-conomic.com/#get-invoices-booked-bookedinvoicenumber)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `bookedInvoiceNumber` | path | an integer | yes |  |

Returns an object with `bookedInvoiceNumber` (an integer), `date?` (a string), `dueDate?` (a string), `currency?` (a string), `grossAmount?` (a number), `remainder?` (a number), `customer?` (an object with `customerNumber?` (an integer)), or null when it is not found.
