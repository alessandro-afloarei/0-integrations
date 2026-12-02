# Mollie

Generated from [`src/catalogue/mollie.ts`](../../src/catalogue/mollie.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `mollie`, imported from `0-integrations/catalogue/mollie`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.mollie.com/reference/authentication
- Base URL: `https://api.mollie.com/v2`

## Sign-in

### OAuth 2

The person consents at `https://my.mollie.com/oauth2/authorize`; the code is exchanged at `https://api.mollie.com/oauth2/tokens`.

Before consenting, the person reads: “Its customer permission also lets it change and delete customers, which cancels their mandates and subscriptions; its sales invoice permission lets it change and delete draft invoices, and issue an invoice by email or mark it paid.”

- Scopes asked: `organizations.read`, `customers.read`, `customers.write`, `payments.read`, `subscriptions.read`, `sales-invoices.read`, `sales-invoices.write`.
- Refresh: a grant with a refresh token is refreshed at `https://api.mollie.com/oauth2/tokens`.
- Revoke: a request the app's OAuth client signs, `DELETE https://api.mollie.com/oauth2/tokens`, with the refresh token.

```ts
import { mollie } from '0-integrations/catalogue/mollie';

// In integrations({ ... }):
entries: [mollie],
oauth: { mollie: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/mollie; the person starts with a form posted to https://app.example.com/api/integrations/connect/mollie.
const api = await app.open(mollie, connectionId, owner);
const answer = await api?.customers.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Advanced access token | the person, secret |  |  | For your own Mollie organization: an advanced access token (access_…) made under Developers > API access tokens in the Web app (only an Admin can make one), with the permissions organizations.read, which sign-in reads, and customers.read, customers.write, payments.read, subscriptions.read, sales-invoices.read and sales-invoices.write. An app that talks to the Mollie API on behalf of other users connects with the OAuth 2 sign-in. |

```ts
import { mollie } from '0-integrations/catalogue/mollie';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(mollie, 'key')],

// The person's form posts { secret: { accessToken } } to https://app.example.com/api/integrations/connect/mollie.
const api = await app.open(mollie, connectionId, owner);
const answer = await api?.customers.list();
```

## Operations

A key ending in `?` may be missing or null.

### `customers.list`

`GET /customers` · [docs](https://docs.mollie.com/reference/list-customers)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 50 by default, at most 250. |
| `testmode` | query | a boolean | no | true reads test mode. |

Returns an object with `_embedded` (an object with `customers` (a list, each an object with `id` (a string), `name?` (a string), `email?` (a string), `mode?` (a string), `createdAt?` (a string))).

Paged (`nextUrl`): a walk reads the records at `_embedded.customers`.

### `customers.get`

`GET /customers/{customerId}` · [docs](https://docs.mollie.com/reference/get-customer)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customerId` | path | a string | yes |  |
| `testmode` | query | a boolean | no | true reads test mode. |

Returns an object with `id` (a string), `name?` (a string), `email?` (a string), `mode?` (a string), `createdAt?` (a string), or null when it is not found.

### `customers.create`

`POST /customers` · [docs](https://docs.mollie.com/reference/create-customer)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | a string | no |  |
| `email` | body | a string | no |  |
| `testmode` | body | a boolean | no | true creates it in test mode. |

Returns an object with `id` (a string), `name?` (a string), `email?` (a string), `mode?` (a string), `createdAt?` (a string).

### `salesInvoices.list`

`GET /sales-invoices` · [docs](https://docs.mollie.com/reference/list-sales-invoices)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 50 by default, at most 250. |
| `testmode` | query | a boolean | no | true reads test mode. |

Returns an object with `_embedded` (an object with `invoices` (a list, each an object with `id` (a string), `invoiceNumber?` (a string), `status?` (a string), `recipientIdentifier?` (a string), `totalAmount?` (an object with `currency?` (a string), `value?` (a string)), `profileId?` (a string), `createdAt?` (a string), `issuedAt?` (a string))).

Paged (`nextUrl`): a walk reads the records at `_embedded.invoices`.

### `salesInvoices.get`

`GET /sales-invoices/{salesInvoiceId}` · [docs](https://docs.mollie.com/reference/get-sales-invoice)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `salesInvoiceId` | path | a string | yes |  |
| `testmode` | query | a boolean | no | true reads test mode. |

Returns an object with `id` (a string), `invoiceNumber?` (a string), `status?` (a string), `recipientIdentifier?` (a string), `totalAmount?` (an object with `currency?` (a string), `value?` (a string)), `profileId?` (a string), `createdAt?` (a string), `issuedAt?` (a string), or null when it is not found.

### `salesInvoices.create`

`POST /sales-invoices` · [docs](https://docs.mollie.com/reference/create-sales-invoice)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | body | `draft` | yes | draft: not sent, not paid, editable. |
| `recipientIdentifier` | body | a string | yes | Your own unique id for the recipient. |
| `recipient` | body | an object with `type` (a string), `givenName?` (a string), `familyName?` (a string), `organizationName?` (a string), `organizationNumber?` (a string), `vatNumber?` (a string), `email` (a string), `phone?` (a string), `streetAndNumber` (a string), `streetAdditional?` (a string), `postalCode` (a string), `city` (a string), `region?` (a string), `country` (a string), `locale` (a string) | yes | type is consumer (givenName, familyName) or business (organizationName, with organizationNumber or vatNumber). |
| `lines` | body | a list, each an object with `description` (a string), `quantity` (an integer), `vatRate` (a string), `unitPrice` (an object with `currency` (a string), `value` (a string)) | yes | Every line in the invoice's one currency. |
| `paymentTerm` | body | a string, one of `7 days`, `14 days`, `30 days`, `45 days`, `60 days`, `90 days`, `120 days` | no |  |
| `vatMode` | body | a string, one of `exclusive`, `inclusive` | no |  |
| `memo` | body | a string | no | Shown on the invoice PDF. |
| `profileId` | body | a string | yes | The profile (pfl_…) it belongs to. |
| `testmode` | body | a boolean | no | true creates it in test mode. |

Returns an object with `id` (a string), `invoiceNumber?` (a string), `status?` (a string), `recipientIdentifier?` (a string), `totalAmount?` (an object with `currency?` (a string), `value?` (a string)), `profileId?` (a string), `createdAt?` (a string), `issuedAt?` (a string).

### `payments.list`

`GET /payments` · [docs](https://docs.mollie.com/reference/list-payments)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 50 by default, at most 250. |
| `profileId` | query | a string | yes | The profile (pfl_…) it belongs to. |
| `testmode` | query | a boolean | no | true reads test mode. |

Returns an object with `_embedded` (an object with `payments` (a list, each an object with `id` (a string), `status?` (a string), `description?` (a string), `amount?` (an object with `currency?` (a string), `value?` (a string)), `customerId?` (a string), `subscriptionId?` (a string), `profileId?` (a string), `createdAt?` (a string))).

Paged (`nextUrl`): a walk reads the records at `_embedded.payments`.

### `payments.get`

`GET /payments/{paymentId}` · [docs](https://docs.mollie.com/reference/get-payment)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `paymentId` | path | a string | yes |  |
| `testmode` | query | a boolean | no | true reads test mode. |

Returns an object with `id` (a string), `status?` (a string), `description?` (a string), `amount?` (an object with `currency?` (a string), `value?` (a string)), `customerId?` (a string), `subscriptionId?` (a string), `profileId?` (a string), `createdAt?` (a string), or null when it is not found.

### `subscriptions.list`

`GET /subscriptions` · [docs](https://docs.mollie.com/reference/list-all-subscriptions)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 50 by default, at most 250. |
| `profileId` | query | a string | no | With OAuth, one profile; left out, every profile. |
| `testmode` | query | a boolean | no | true reads test mode. |

Returns an object with `_embedded` (an object with `subscriptions` (a list, each an object with `id` (a string), `status` (a string), `amount` (an object with `currency?` (a string), `value?` (a string)), `interval` (a string), `startDate` (a string), `nextPaymentDate?` (a string), `customerId` (a string), `createdAt` (a string))).

Paged (`nextUrl`): a walk reads the records at `_embedded.subscriptions`.

### `subscriptions.get`

`GET /customers/{customerId}/subscriptions/{subscriptionId}` · [docs](https://docs.mollie.com/reference/get-subscription)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customerId` | path | a string | yes |  |
| `subscriptionId` | path | a string | yes |  |
| `testmode` | query | a boolean | no | true reads test mode. |

Returns an object with `id` (a string), `status` (a string), `amount` (an object with `currency?` (a string), `value?` (a string)), `interval` (a string), `startDate` (a string), `nextPaymentDate?` (a string), `customerId` (a string), `createdAt` (a string), or null when it is not found.
