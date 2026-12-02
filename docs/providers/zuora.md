# Zuora

Generated from [`src/catalogue/zuora.ts`](../../src/catalogue/zuora.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `zuora`, imported from `0-integrations/catalogue/zuora`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.zuora.com/v1-api-reference/api/oauth/createtoken
- Base URL: `https://{restHost}`

## Sign-in

### Token

What the person enters is posted to `https://{restHost}/oauth/token` for a short-lived token, asked again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `restHost` | REST host | the person |  | `rest.zuora.com`, `rest.na.zuora.com`, `rest.eu.zuora.com`, `rest.ap.zuora.com`, `rest.test.zuora.com`, `rest.sandbox.na.zuora.com`, `rest.apisandbox.zuora.com`, `rest.test.eu.zuora.com`, `rest.sandbox.eu.zuora.com`, `rest.test.ap.zuora.com` | Your tenant's REST host, from the table of REST endpoints (rest.zuora.com is US production, Cloud 2). The wrong one refuses the client. |
| `clientId` | Client ID | the person |  |  |  |
| `clientSecret` | Client secret | the person, secret |  |  | An OAuth client your Zuora administrator creates for a user under Settings, Administration, Manage Users. It acts with that user's permissions: creating a standalone invoice needs Modify Invoice and Create Standalone Invoice. |

```ts
import { zuora } from '0-integrations/catalogue/zuora';

// In integrations({ ... }):
entries: [zuora],

// The person's form posts { secret: { clientSecret }, values: { restHost, clientId } } to https://app.example.com/api/integrations/connect/zuora.
const api = await app.open(zuora, connectionId, owner);
const answer = await api?.accounts.list();
```

## Operations

A key ending in `?` may be missing or null.

### `accounts.list`

`GET /object-query/accounts` · [docs](https://developer.zuora.com/v1-api-reference/api/object-queries/queryaccounts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | an integer | no | 1 to 99; 10 by default. |

Returns an object with `data` (a list, each an object with `id` (a string), `accountNumber?` (a string), `name?` (a string), `status?` (a string), `currency?` (a string), `balance?` (a number), `createdDate?` (a string), `updatedDate?` (a string)).

Paged (`cursor`): a walk reads the records at `data`.

### `accounts.get`

`GET /object-query/accounts/{key}` · [docs](https://developer.zuora.com/v1-api-reference/api/object-queries/queryaccountbykey)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `key` | path | a string | yes | The object's ID or number. |

Returns an object with `id` (a string), `accountNumber?` (a string), `name?` (a string), `status?` (a string), `currency?` (a string), `balance?` (a number), `createdDate?` (a string), `updatedDate?` (a string).

### `accounts.create`

`POST /v1/accounts` · [docs](https://developer.zuora.com/v1-api-reference/api/accounts/post_account)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | a string | yes |  |
| `currency` | body | a string | yes |  |
| `billToContact` | body | an object with `firstName` (a string), `lastName` (a string), `workEmail?` (a string), `personalEmail?` (a string), `address1?` (a string), `address2?` (a string), `city?` (a string), `state?` (a string), `zipCode?` (a string), `country?` (a string), `workPhone?` (a string), `mobilePhone?` (a string) | yes |  |
| `autoPay` | body | `false` | yes | Fixed: future payments are not billed automatically when due. |
| `billCycleDay` | body | an integer | yes | The day bill runs invoice the account: 1 to 31 (31 the month's end), or 0 to set it automatically. |
| `accountNumber` | body | a string | no | Zuora makes one when left out. |

Returns an object with `success?` (a boolean), `accountId?` (a string), `accountNumber?` (a string).

### `accounts.update`

`PUT /v1/accounts/{account_key}` · [docs](https://developer.zuora.com/v1-api-reference/api/accounts/put_account)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `account_key` | path | a string | yes | The account number or ID. |
| `name` | body | a string | no |  |
| `billToContact` | body | an object with `firstName?` (a string), `lastName?` (a string), `address1?` (a string), `address2?` (a string), `city?` (a string), `state?` (a string), `zipCode?` (a string), `country?` (a string), `workPhone?` (a string), `mobilePhone?` (a string) | no |  |

Returns an object with `success?` (a boolean).

### `invoices.list`

`GET /object-query/invoices` · [docs](https://developer.zuora.com/v1-api-reference/api/object-queries/queryinvoices)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | an integer | no | 1 to 99; 10 by default. |

Returns an object with `data` (a list, each an object with `id` (a string), `invoiceNumber?` (a string), `status?` (a string), `accountId?` (a string), `amount?` (a number), `balance?` (a number), `currency?` (a string), `invoiceDate?` (a string)).

Paged (`cursor`): a walk reads the records at `data`.

### `invoices.get`

`GET /object-query/invoices/{key}` · [docs](https://developer.zuora.com/v1-api-reference/api/object-queries/queryinvoicebykey)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `key` | path | a string | yes | The object's ID or number. |

Returns an object with `id` (a string), `invoiceNumber?` (a string), `status?` (a string), `accountId?` (a string), `amount?` (a number), `balance?` (a number), `currency?` (a string), `invoiceDate?` (a string).

### `invoices.create`

`POST /v1/invoices` · [docs](https://developer.zuora.com/v1-api-reference/api/invoices/post_standaloneinvoice)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `accountId` | body | a string | no |  |
| `accountNumber` | body | a string | no |  |
| `invoiceDate` | body | a string | yes | yyyy-mm-dd, not in a closed accounting period. |
| `status` | body | `Draft` | yes |  |
| `dueDate` | body | a string | no | yyyy-mm-dd. |
| `invoiceItems` | body | a list, each an object with `amount` (a number), `serviceStartDate` (a string), `chargeName?` (a string), `productRatePlanChargeId?` (a string), `description?` (a string), `quantity?` (a number), `unitPrice?` (a number) | no | At most 1,000; chargeName is needed on an item without productRatePlanChargeId. |

Give every argument of at least one set: `accountId`; or `accountNumber`.

Returns an object with `id` (a string), `invoiceNumber?` (a string), `status?` (a string), `accountId?` (a string), `amount?` (a number), `balance?` (a number), `currency?` (a string), `invoiceDate?` (a string).

### `payments.list`

`GET /object-query/payments` · [docs](https://developer.zuora.com/v1-api-reference/api/object-queries/querypayments)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | an integer | no | 1 to 99; 10 by default. |

Returns an object with `data` (a list, each an object with `id` (a string), `paymentNumber?` (a string), `status?` (a string), `accountId?` (a string), `amount?` (a number), `currency?` (a string), `effectiveDate?` (a string), `createdDate?` (a string)).

Paged (`cursor`): a walk reads the records at `data`.

### `payments.get`

`GET /object-query/payments/{key}` · [docs](https://developer.zuora.com/v1-api-reference/api/object-queries/querypaymentbykey)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `key` | path | a string | yes | The object's ID or number. |

Returns an object with `id` (a string), `paymentNumber?` (a string), `status?` (a string), `accountId?` (a string), `amount?` (a number), `currency?` (a string), `effectiveDate?` (a string), `createdDate?` (a string).

### `subscriptions.list`

`GET /object-query/subscriptions` · [docs](https://developer.zuora.com/v1-api-reference/api/object-queries/querysubscriptions)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | an integer | no | 1 to 99; 10 by default. |

Returns an object with `data` (a list, each an object with `id` (a string), `name?` (a string), `status?` (a string), `accountId?` (a string), `termType?` (a string), `termEndDate?` (a string), `currency?` (a string), `createdDate?` (a string)).

Paged (`cursor`): a walk reads the records at `data`.

### `subscriptions.get`

`GET /object-query/subscriptions/{key}` · [docs](https://developer.zuora.com/v1-api-reference/api/object-queries/querysubscriptionbykey)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `key` | path | a string | yes | The object's ID or number. |

Returns an object with `id` (a string), `name?` (a string), `status?` (a string), `accountId?` (a string), `termType?` (a string), `termEndDate?` (a string), `currency?` (a string), `createdDate?` (a string).

### `products.list`

`GET /object-query/products` · [docs](https://developer.zuora.com/v1-api-reference/api/object-queries/queryproducts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | an integer | no | 1 to 99; 10 by default. |

Returns an object with `data` (a list, each an object with `id` (a string), `name?` (a string), `description?` (a string), `effectiveStartDate?` (a string), `effectiveEndDate?` (a string), `createdDate?` (a string), `updatedDate?` (a string)).

Paged (`cursor`): a walk reads the records at `data`.
