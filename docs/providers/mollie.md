# Mollie

Generated from [`src/catalogue/mollie.ts`](../../src/catalogue/mollie.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.mollie.com/reference/authentication>
- Import: `import { mollie } from '0-integrations/catalogue/mollie'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.mollie.com/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.mollie` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://my.mollie.com/oauth2/authorize`; the code is exchanged at `https://api.mollie.com/oauth2/tokens`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “Its customer permission also lets it change and delete customers, which cancels their mandates and subscriptions; its sales invoice permission lets it change and delete draft invoices, and issue an invoice by email or mark it paid.”

- Redirect URI: `<baseUrl>/callback/mollie`.
- Scopes: `organizations.read`, `customers.read`, `customers.write`, `payments.read`, `subscriptions.read`, `sales-invoices.read`, `sales-invoices.write`.
- Refresh: `https://api.mollie.com/oauth2/tokens`.
- Revoke: client-authenticated `DELETE https://api.mollie.com/oauth2/tokens` with refresh token (`{clientId}` is the OAuth client id).

### Key

Use `signInWith(mollie, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accessToken` | Advanced access token | the user, secret | For your own Mollie organization: an advanced access token (access\_…) made under Developers \> API access tokens in the Web app (only an Admin can make one), with the permissions organizations.read, which sign-in reads, and customers.read, customers.write, payments.read, subscriptions.read, sales-invoices.read and sales-invoices.write. An app that talks to the Mollie API on behalf of other users connects with the OAuth 2 sign-in. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.customers.list(…)`

`GET /customers` · [docs](<https://docs.mollie.com/reference/list-customers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 50 by default, at most 250. |
| `testmode` | query | `boolean` | no | true reads test mode. |

Yields `{ id: string; name?: string; email?: string; mode?: string; createdAt?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{customerId}` · [docs](<https://docs.mollie.com/reference/get-customer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customerId` | path | `string` | yes |  |
| `testmode` | query | `boolean` | no | true reads test mode. |

Returns `{ id: string; name?: string; email?: string; mode?: string; createdAt?: string }` (or `null` on 404).

### `api.customers.create(…)`

`POST /customers` · [docs](<https://docs.mollie.com/reference/create-customer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | `string` | no |  |
| `email` | body | `string` | no |  |
| `testmode` | body | `boolean` | no | true creates it in test mode. |

Returns `{ id: string; name?: string; email?: string; mode?: string; createdAt?: string }`.

Takes an [`idempotencyKey`](../modules/client.md#a-write-that-is-made-once), sent as `idempotency-key`.

### `api.salesInvoices.list(…)`

`GET /sales-invoices` · [docs](<https://docs.mollie.com/reference/list-sales-invoices>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 50 by default, at most 250. |
| `testmode` | query | `boolean` | no | true reads test mode. |

Yields `{ id: string; invoiceNumber?: string; status?: string; recipientIdentifier?: string; totalAmount?: { currency?: string; value?: string }; profileId?: string; createdAt?: string; issuedAt?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.salesInvoices.get(…)`

`GET /sales-invoices/{salesInvoiceId}` · [docs](<https://docs.mollie.com/reference/get-sales-invoice>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `salesInvoiceId` | path | `string` | yes |  |
| `testmode` | query | `boolean` | no | true reads test mode. |

Returns `{ id: string; invoiceNumber?: string; status?: string; recipientIdentifier?: string; totalAmount?: { currency?: string; value?: string }; profileId?: string; createdAt?: string; issuedAt?: string }` (or `null` on 404).

### `api.salesInvoices.create(…)`

`POST /sales-invoices` · [docs](<https://docs.mollie.com/reference/create-sales-invoice>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | body | `"draft"` | yes | draft: not sent, not paid, editable. |
| `recipientIdentifier` | body | `string` | yes | Your own unique id for the recipient. |
| `recipient` | body | `{ type: string; givenName?: string; familyName?: string; organizationName?: string; organizationNumber?: string; vatNumber?: string; email: string; phone?: string; streetAndNumber: string; streetAdditional?: string; postalCode: string; city: string; region?: string; country: string; locale: string }` | yes | type is consumer (givenName, familyName) or business (organizationName, with organizationNumber or vatNumber). |
| `lines` | body | `{ description: string; quantity: integer; vatRate: string; unitPrice: { currency: string; value: string } }[]` | yes | Every line in the invoice's one currency. |
| `paymentTerm` | body | `string` (`7 days`, `14 days`, `30 days`, `45 days`, `60 days`, `90 days`, `120 days`) | no |  |
| `vatMode` | body | `string` (`exclusive`, `inclusive`) | no |  |
| `memo` | body | `string` | no | Shown on the invoice PDF. |
| `profileId` | body | `string` | yes | The profile (pfl\_…) it belongs to. |
| `testmode` | body | `boolean` | no | true creates it in test mode. |

Returns `{ id: string; invoiceNumber?: string; status?: string; recipientIdentifier?: string; totalAmount?: { currency?: string; value?: string }; profileId?: string; createdAt?: string; issuedAt?: string }`.

Takes an [`idempotencyKey`](../modules/client.md#a-write-that-is-made-once), sent as `idempotency-key`.

### `api.payments.list(…)`

`GET /payments` · [docs](<https://docs.mollie.com/reference/list-payments>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 50 by default, at most 250. |
| `profileId` | query | `string` | yes | The profile (pfl\_…) it belongs to. |
| `testmode` | query | `boolean` | no | true reads test mode. |

Yields `{ id: string; status?: string; description?: string; amount?: { currency?: string; value?: string }; customerId?: string; subscriptionId?: string; profileId?: string; createdAt?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.payments.get(…)`

`GET /payments/{paymentId}` · [docs](<https://docs.mollie.com/reference/get-payment>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `paymentId` | path | `string` | yes |  |
| `testmode` | query | `boolean` | no | true reads test mode. |

Returns `{ id: string; status?: string; description?: string; amount?: { currency?: string; value?: string }; customerId?: string; subscriptionId?: string; profileId?: string; createdAt?: string }` (or `null` on 404).

### `api.subscriptions.list(…)`

`GET /subscriptions` · [docs](<https://docs.mollie.com/reference/list-all-subscriptions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 50 by default, at most 250. |
| `profileId` | query | `string` | no | With OAuth, one profile; left out, every profile. |
| `testmode` | query | `boolean` | no | true reads test mode. |

Yields `{ id: string; status: string; amount: { currency?: string; value?: string }; interval: string; startDate: string; nextPaymentDate?: string; customerId: string; createdAt: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.subscriptions.get(…)`

`GET /customers/{customerId}/subscriptions/{subscriptionId}` · [docs](<https://docs.mollie.com/reference/get-subscription>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customerId` | path | `string` | yes |  |
| `subscriptionId` | path | `string` | yes |  |
| `testmode` | query | `boolean` | no | true reads test mode. |

Returns `{ id: string; status: string; amount: { currency?: string; value?: string }; interval: string; startDate: string; nextPaymentDate?: string; customerId: string; createdAt: string }` (or `null` on 404).
