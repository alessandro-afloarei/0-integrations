# Zuora

Generated from [`src/catalogue/zuora.ts`](../../src/catalogue/zuora.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.zuora.com/v1-api-reference/api/oauth/createtoken>
- Import: `import { zuora } from '0-integrations/catalogue/zuora'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{restHost}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Token

Credentials are posted to `https://{restHost}/oauth/token` for a short-lived token, sent as a Bearer token in `authorization` and renewed on expiry or 401; nothing is revoked.

| Field | Title | Entered by | Choices | Help |
|---|---|---|---|---|
| `restHost` | REST host | the user | `rest.zuora.com`, `rest.na.zuora.com`, `rest.eu.zuora.com`, `rest.ap.zuora.com`, `rest.test.zuora.com`, `rest.sandbox.na.zuora.com`, `rest.apisandbox.zuora.com`, `rest.test.eu.zuora.com`, `rest.sandbox.eu.zuora.com`, `rest.test.ap.zuora.com` | Your tenant's REST host, from the table of REST endpoints (rest.zuora.com is US production, Cloud 2). The wrong one refuses the client. |
| `clientId` | Client ID | the user |  |  |
| `clientSecret` | Client secret | the user, secret |  | An OAuth client your Zuora administrator creates for a user under Settings, Administration, Manage Users. It acts with that user's permissions: creating a standalone invoice needs Modify Invoice and Create Standalone Invoice. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.accounts.list(…)`

`GET /object-query/accounts` · [docs](<https://developer.zuora.com/v1-api-reference/api/object-queries/queryaccounts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | `integer` | no | 1 to 99; 10 by default. |
| `filter[]` | query | `string` | no | One condition, `{field}.{op}:{value}` (`updateddate.GE:2024-01-01T00:00:00Z`); `op` is EQ, NE, LT, LE, GT, GE, SW or IN. |

Yields `{ id: string; accountNumber?: string; name?: string; status?: string; currency?: string; balance?: number; createdDate?: string; updatedDate?: string }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `filter[]`, sent as `updateddate.GE:{since}`.

### `api.accounts.get(…)`

`GET /object-query/accounts/{key}` · [docs](<https://developer.zuora.com/v1-api-reference/api/object-queries/queryaccountbykey>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `key` | path | `string` | yes | The object's ID or number. |

Returns `{ id: string; accountNumber?: string; name?: string; status?: string; currency?: string; balance?: number; createdDate?: string; updatedDate?: string }`.

### `api.accounts.create(…)`

`POST /v1/accounts` · [docs](<https://developer.zuora.com/v1-api-reference/api/accounts/post_account>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | `string` | yes |  |
| `currency` | body | `string` | yes |  |
| `billToContact` | body | `{ firstName: string; lastName: string; workEmail?: string; personalEmail?: string; address1?: string; address2?: string; city?: string; state?: string; zipCode?: string; country?: string; workPhone?: string; mobilePhone?: string }` | yes |  |
| `autoPay` | body | `false` | yes | Fixed: future payments are not billed automatically when due. |
| `billCycleDay` | body | `integer` | yes | The day bill runs invoice the account: 1 to 31 (31 the month's end), or 0 to set it automatically. |
| `accountNumber` | body | `string` | no | Zuora makes one when left out. |

Returns `{ success?: boolean; accountId?: string; accountNumber?: string }`.

Takes an [`idempotencyKey`](../modules/client.md#a-write-that-is-made-once) of up to 254 characters, sent as `idempotency-key`.

### `api.accounts.update(…)`

`PUT /v1/accounts/{account_key}` · [docs](<https://developer.zuora.com/v1-api-reference/api/accounts/put_account>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_key` | path | `string` | yes | The account number or ID. |
| `name` | body | `string` | no |  |
| `billToContact` | body | `{ firstName?: string; lastName?: string; address1?: string; address2?: string; city?: string; state?: string; zipCode?: string; country?: string; workPhone?: string; mobilePhone?: string }` | no |  |

Returns `{ success?: boolean }`.

### `api.invoices.list(…)`

`GET /object-query/invoices` · [docs](<https://developer.zuora.com/v1-api-reference/api/object-queries/queryinvoices>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | `integer` | no | 1 to 99; 10 by default. |
| `filter[]` | query | `string` | no | One condition, `{field}.{op}:{value}` (`updateddate.GE:2024-01-01T00:00:00Z`); `op` is EQ, NE, LT, LE, GT, GE, SW or IN. |

Yields `{ id: string; invoiceNumber?: string; status?: string; accountId?: string; amount?: number; balance?: number; currency?: string; invoiceDate?: string }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `filter[]`, sent as `updateddate.GE:{since}`.

### `api.invoices.get(…)`

`GET /object-query/invoices/{key}` · [docs](<https://developer.zuora.com/v1-api-reference/api/object-queries/queryinvoicebykey>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `key` | path | `string` | yes | The object's ID or number. |

Returns `{ id: string; invoiceNumber?: string; status?: string; accountId?: string; amount?: number; balance?: number; currency?: string; invoiceDate?: string }`.

### `api.invoices.create(…)`

`POST /v1/invoices` · [docs](<https://developer.zuora.com/v1-api-reference/api/invoices/post_standaloneinvoice>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `accountId` | body | `string` | no |  |
| `accountNumber` | body | `string` | no |  |
| `invoiceDate` | body | `string` | yes | yyyy-mm-dd, not in a closed accounting period. |
| `status` | body | `"Draft"` | yes |  |
| `dueDate` | body | `string` | no | yyyy-mm-dd. |
| `invoiceItems` | body | `{ amount: number; serviceStartDate: string; chargeName?: string; productRatePlanChargeId?: string; description?: string; quantity?: number; unitPrice?: number }[]` | no | At most 1,000; chargeName is needed on an item without productRatePlanChargeId. |

Require at least one set: `accountId`; or `accountNumber`.

Returns `{ id: string; invoiceNumber?: string; status?: string; accountId?: string; amount?: number; balance?: number; currency?: string; invoiceDate?: string }`.

Takes an [`idempotencyKey`](../modules/client.md#a-write-that-is-made-once) of up to 254 characters, sent as `idempotency-key`.

### `api.payments.list(…)`

`GET /object-query/payments` · [docs](<https://developer.zuora.com/v1-api-reference/api/object-queries/querypayments>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | `integer` | no | 1 to 99; 10 by default. |
| `filter[]` | query | `string` | no | One condition, `{field}.{op}:{value}` (`updateddate.GE:2024-01-01T00:00:00Z`); `op` is EQ, NE, LT, LE, GT, GE, SW or IN. |

Yields `{ id: string; paymentNumber?: string; status?: string; accountId?: string; amount?: number; currency?: string; effectiveDate?: string; createdDate?: string }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `filter[]`, sent as `updateddate.GE:{since}`.

### `api.payments.get(…)`

`GET /object-query/payments/{key}` · [docs](<https://developer.zuora.com/v1-api-reference/api/object-queries/querypaymentbykey>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `key` | path | `string` | yes | The object's ID or number. |

Returns `{ id: string; paymentNumber?: string; status?: string; accountId?: string; amount?: number; currency?: string; effectiveDate?: string; createdDate?: string }`.

### `api.subscriptions.list(…)`

`GET /object-query/subscriptions` · [docs](<https://developer.zuora.com/v1-api-reference/api/object-queries/querysubscriptions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | `integer` | no | 1 to 99; 10 by default. |
| `filter[]` | query | `string` | no | One condition, `{field}.{op}:{value}` (`updateddate.GE:2024-01-01T00:00:00Z`); `op` is EQ, NE, LT, LE, GT, GE, SW or IN. |

Yields `{ id: string; name?: string; status?: string; accountId?: string; termType?: string; termEndDate?: string; currency?: string; createdDate?: string }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `filter[]`, sent as `updateddate.GE:{since}`.

### `api.subscriptions.get(…)`

`GET /object-query/subscriptions/{key}` · [docs](<https://developer.zuora.com/v1-api-reference/api/object-queries/querysubscriptionbykey>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `key` | path | `string` | yes | The object's ID or number. |

Returns `{ id: string; name?: string; status?: string; accountId?: string; termType?: string; termEndDate?: string; currency?: string; createdDate?: string }`.

### `api.products.list(…)`

`GET /object-query/products` · [docs](<https://developer.zuora.com/v1-api-reference/api/object-queries/queryproducts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | `integer` | no | 1 to 99; 10 by default. |
| `filter[]` | query | `string` | no | One condition, `{field}.{op}:{value}` (`updateddate.GE:2024-01-01T00:00:00Z`); `op` is EQ, NE, LT, LE, GT, GE, SW or IN. |

Yields `{ id: string; name?: string; description?: string; effectiveStartDate?: string; effectiveEndDate?: string; createdDate?: string; updatedDate?: string }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `filter[]`, sent as `updateddate.GE:{since}`.
