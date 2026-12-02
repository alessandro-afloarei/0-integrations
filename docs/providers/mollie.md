# Mollie

Generated from [`src/catalogue/mollie.ts`](../../src/catalogue/mollie.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.mollie.com/reference/authentication>
- Id: `mollie`, imported from `0-integrations/catalogue/mollie`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.mollie.com/v2`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.mollie` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://my.mollie.com/oauth2/authorize`; the code is exchanged at `https://api.mollie.com/oauth2/tokens`; the access token is sent on every call as a Bearer token in `authorization`.

Before consenting, the person reads: “Its customer permission also lets it change and delete customers, which cancels their mandates and subscriptions; its sales invoice permission lets it change and delete draft invoices, and issue an invoice by email or mark it paid.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/mollie`.
- Scopes asked: `organizations.read`, `customers.read`, `customers.write`, `payments.read`, `subscriptions.read`, `sales-invoices.read`, `sales-invoices.write`.
- Refresh: a grant with a refresh token is refreshed at `https://api.mollie.com/oauth2/tokens`.
- Revoke: a request the app's OAuth client signs, `DELETE https://api.mollie.com/oauth2/tokens`, with the refresh token; `{clientId}` is the app's OAuth client id.

### Key

Offered in place of the first sign-in by `signInWith(mollie, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Advanced access token | the person, secret |  |  | For your own Mollie organization: an advanced access token (access\_…) made under Developers \> API access tokens in the Web app (only an Admin can make one), with the permissions organizations.read, which sign-in reads, and customers.read, customers.write, payments.read, subscriptions.read, sales-invoices.read and sales-invoices.write. An app that talks to the Mollie API on behalf of other users connects with the OAuth 2 sign-in. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.customers.list(…)`

`GET /customers` · [docs](<https://docs.mollie.com/reference/list-customers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 50 by default, at most 250. |
| `testmode` | query | a boolean | no | true reads test mode. |

Yields each record: an object with `id` (a string), `name?` (a string), `email?` (a string), `mode?` (a string), `createdAt?` (a string).

Paged (`nextUrl`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{customerId}` · [docs](<https://docs.mollie.com/reference/get-customer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customerId` | path | a string | yes |  |
| `testmode` | query | a boolean | no | true reads test mode. |

Returns an object with `id` (a string), `name?` (a string), `email?` (a string), `mode?` (a string), `createdAt?` (a string), or `null` when it is not found.

### `api.customers.create(…)`

`POST /customers` · [docs](<https://docs.mollie.com/reference/create-customer>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | a string | no |  |
| `email` | body | a string | no |  |
| `testmode` | body | a boolean | no | true creates it in test mode. |

Returns an object with `id` (a string), `name?` (a string), `email?` (a string), `mode?` (a string), `createdAt?` (a string).

### `api.salesInvoices.list(…)`

`GET /sales-invoices` · [docs](<https://docs.mollie.com/reference/list-sales-invoices>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 50 by default, at most 250. |
| `testmode` | query | a boolean | no | true reads test mode. |

Yields each record: an object with `id` (a string), `invoiceNumber?` (a string), `status?` (a string), `recipientIdentifier?` (a string), `totalAmount?` (an object with `currency?` (a string), `value?` (a string)), `profileId?` (a string), `createdAt?` (a string), `issuedAt?` (a string).

Paged (`nextUrl`), read with `for await`.

### `api.salesInvoices.get(…)`

`GET /sales-invoices/{salesInvoiceId}` · [docs](<https://docs.mollie.com/reference/get-sales-invoice>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `salesInvoiceId` | path | a string | yes |  |
| `testmode` | query | a boolean | no | true reads test mode. |

Returns an object with `id` (a string), `invoiceNumber?` (a string), `status?` (a string), `recipientIdentifier?` (a string), `totalAmount?` (an object with `currency?` (a string), `value?` (a string)), `profileId?` (a string), `createdAt?` (a string), `issuedAt?` (a string), or `null` when it is not found.

### `api.salesInvoices.create(…)`

`POST /sales-invoices` · [docs](<https://docs.mollie.com/reference/create-sales-invoice>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | body | `draft` | yes | draft: not sent, not paid, editable. |
| `recipientIdentifier` | body | a string | yes | Your own unique id for the recipient. |
| `recipient` | body | an object with `type` (a string), `givenName?` (a string), `familyName?` (a string), `organizationName?` (a string), `organizationNumber?` (a string), `vatNumber?` (a string), `email` (a string), `phone?` (a string), `streetAndNumber` (a string), `streetAdditional?` (a string), `postalCode` (a string), `city` (a string), `region?` (a string), `country` (a string), `locale` (a string) | yes | type is consumer (givenName, familyName) or business (organizationName, with organizationNumber or vatNumber). |
| `lines` | body | a list, each an object with `description` (a string), `quantity` (an integer), `vatRate` (a string), `unitPrice` (an object with `currency` (a string), `value` (a string)) | yes | Every line in the invoice's one currency. |
| `paymentTerm` | body | a string, one of `7 days`, `14 days`, `30 days`, `45 days`, `60 days`, `90 days`, `120 days` | no |  |
| `vatMode` | body | a string, one of `exclusive`, `inclusive` | no |  |
| `memo` | body | a string | no | Shown on the invoice PDF. |
| `profileId` | body | a string | yes | The profile (pfl\_…) it belongs to. |
| `testmode` | body | a boolean | no | true creates it in test mode. |

Returns an object with `id` (a string), `invoiceNumber?` (a string), `status?` (a string), `recipientIdentifier?` (a string), `totalAmount?` (an object with `currency?` (a string), `value?` (a string)), `profileId?` (a string), `createdAt?` (a string), `issuedAt?` (a string).

### `api.payments.list(…)`

`GET /payments` · [docs](<https://docs.mollie.com/reference/list-payments>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 50 by default, at most 250. |
| `profileId` | query | a string | yes | The profile (pfl\_…) it belongs to. |
| `testmode` | query | a boolean | no | true reads test mode. |

Yields each record: an object with `id` (a string), `status?` (a string), `description?` (a string), `amount?` (an object with `currency?` (a string), `value?` (a string)), `customerId?` (a string), `subscriptionId?` (a string), `profileId?` (a string), `createdAt?` (a string).

Paged (`nextUrl`), read with `for await`.

### `api.payments.get(…)`

`GET /payments/{paymentId}` · [docs](<https://docs.mollie.com/reference/get-payment>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `paymentId` | path | a string | yes |  |
| `testmode` | query | a boolean | no | true reads test mode. |

Returns an object with `id` (a string), `status?` (a string), `description?` (a string), `amount?` (an object with `currency?` (a string), `value?` (a string)), `customerId?` (a string), `subscriptionId?` (a string), `profileId?` (a string), `createdAt?` (a string), or `null` when it is not found.

### `api.subscriptions.list(…)`

`GET /subscriptions` · [docs](<https://docs.mollie.com/reference/list-all-subscriptions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 50 by default, at most 250. |
| `profileId` | query | a string | no | With OAuth, one profile; left out, every profile. |
| `testmode` | query | a boolean | no | true reads test mode. |

Yields each record: an object with `id` (a string), `status` (a string), `amount` (an object with `currency?` (a string), `value?` (a string)), `interval` (a string), `startDate` (a string), `nextPaymentDate?` (a string), `customerId` (a string), `createdAt` (a string).

Paged (`nextUrl`), read with `for await`.

### `api.subscriptions.get(…)`

`GET /customers/{customerId}/subscriptions/{subscriptionId}` · [docs](<https://docs.mollie.com/reference/get-subscription>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customerId` | path | a string | yes |  |
| `subscriptionId` | path | a string | yes |  |
| `testmode` | query | a boolean | no | true reads test mode. |

Returns an object with `id` (a string), `status` (a string), `amount` (an object with `currency?` (a string), `value?` (a string)), `interval` (a string), `startDate` (a string), `nextPaymentDate?` (a string), `customerId` (a string), `createdAt` (a string), or `null` when it is not found.
