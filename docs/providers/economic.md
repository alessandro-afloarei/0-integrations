# Visma e-conomic

Generated from [`src/catalogue/economic.ts`](../../src/catalogue/economic.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://restdocs.e-conomic.com/>
- Import: `import { economic } from '0-integrations/catalogue/economic'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://restapi.e-conomic.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `appKeys.economic` holds the app key.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### Key

The user enters a key, sent on every call in the `x-agreementgranttoken` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `agreementGrantToken` | Agreement grant token | the user, secret | The token e-conomic shows once an accounting user approves this app from its installation link; that user needs the permissions of the role this app was made with. The role decides what the token reaches: only an app made with the Superuser or Sales role can connect, since the Bookkeeping and Project employee roles cannot read the company details the connection checks. Customers and booked invoices need Superuser or Sales, accounts Superuser or Bookkeeping: only Superuser reaches all three. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.accounts.get(…)`

`GET /accounts/{accountNumber}` · [docs](<https://restdocs.e-conomic.com/#accounts>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `accountNumber` | path | `integer` | yes |

Returns `{ accountNumber?: integer; name?: string; accountType?: string; balance?: number; barred?: boolean }` (or `null` on 404).

### `api.customers.get(…)`

`GET /customers/{customerNumber}` · [docs](<https://restdocs.e-conomic.com/#get-customers-customernumber>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `customerNumber` | path | `integer` | yes |

Returns `{ customerNumber: integer; name: string; email?: string; currency: string; barred?: boolean; lastUpdated?: string }` (or `null` on 404).

### `api.invoices.get(…)`

`GET /invoices/booked/{bookedInvoiceNumber}` · [docs](<https://restdocs.e-conomic.com/#get-invoices-booked-bookedinvoicenumber>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `bookedInvoiceNumber` | path | `integer` | yes |

Returns `{ bookedInvoiceNumber: integer; date?: string; dueDate?: string; currency?: string; grossAmount?: number; remainder?: number; customer?: { customerNumber?: integer } }` (or `null` on 404).
