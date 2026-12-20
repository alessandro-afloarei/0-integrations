# Lexware Office

Generated from [`src/catalogue/lexware.ts`](../../src/catalogue/lexware.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.lexware.io/partner/docs/>
- Import: `import { lexware } from '0-integrations/catalogue/lexware'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.lexware.io`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.lexware` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://app.lexware.de/oauth2/authorize`; the code is exchanged at `https://app.lexware.de/oauth2/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/lexware`.
- Scopes: `profile.read`, `contacts.read`, `contacts.write`, `invoices.read`, `invoices.write`, `voucherlist.read`, `vouchers.read`, `articles.read`.
- Refresh: `https://app.lexware.de/oauth2/token`.
- Revoke: RFC 7009 at `https://app.lexware.de/oauth2/revoke`, sending refresh token, else access token.

### Key

Use `signInWith(lexware, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | For your own Lexware Office account: the private API key from https://app.lexware.de/addons/public-api. An app for other accounts connects with OAuth 2: the API terms forbid asking for another licensee's key. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.contacts.list(…)`

`GET /v1/contacts` · [docs](<https://developers.lexware.io/partner/docs/#contacts-endpoint-filtering-contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `size` | query | `integer` | no | Records per page: 25 by default. |
| `email` | query | `string` | no |  |
| `name` | query | `string` | no |  |
| `customer` | query | `boolean` | no |  |
| `vendor` | query | `boolean` | no |  |

Yields `{ id: string; version?: integer; roles?: { customer?: { number?: integer }; vendor?: { number?: integer } }; company?: { name?: string }; person?: { firstName?: string; lastName?: string }; note?: string; archived?: boolean }`.

Paged (`page`), read with `for await`.

### `api.contacts.get(…)`

`GET /v1/contacts/{id}` · [docs](<https://developers.lexware.io/partner/docs/#contacts-endpoint-retrieve-a-contact>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; version?: integer; roles?: { customer?: { number?: integer }; vendor?: { number?: integer } }; company?: { name?: string }; person?: { firstName?: string; lastName?: string }; note?: string; archived?: boolean }` (or `null` on 404).

### `api.contacts.create(…)`

`POST /v1/contacts` · [docs](<https://developers.lexware.io/partner/docs/#contacts-endpoint-create-a-contact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `version` | body | `integer` | yes | Set to 0. |
| `roles` | body | `{ customer?: {}; vendor?: {} }` | yes | Each role an empty object. |
| `company` | body | `{ name: string; taxNumber?: string; vatRegistrationId?: string }` | no | A company contact: no person beside it. |
| `person` | body | `{ lastName: string; firstName?: string; salutation?: string }` | no | A private person: no company beside it. |
| `addresses` | body | `{ billing?: { countryCode: string; supplement?: string; street?: string; zip?: string; city?: string }[]; shipping?: { countryCode: string; supplement?: string; street?: string; zip?: string; city?: string }[] }` | no | At most one of each. |
| `emailAddresses` | body | `{ business?: string[]; office?: string[]; private?: string[]; other?: string[] }` | no |  |
| `phoneNumbers` | body | `{ business?: string[]; office?: string[]; mobile?: string[]; private?: string[] }` | no |  |
| `note` | body | `string` | no |  |

Require at least one set: `company` and `roles.customer`; or `company` and `roles.vendor`; or `person` and `roles.customer`; or `person` and `roles.vendor`.

Returns `{ id: string; resourceUri?: string; createdDate?: string; updatedDate?: string; version?: integer }`.

### `api.invoices.list(…)`

`GET /v1/voucherlist` · [docs](<https://developers.lexware.io/partner/docs/#voucherlist-endpoint>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `voucherType` | query | `"invoice"` | yes |  |
| `voucherStatus` | query | `string` | yes | A comma-separated list of statuses (draft, open, paid, voided …), or any. |
| `size` | query | `integer` | no | Records per page: 25 by default. |

Yields `{ id: string; voucherStatus?: string; voucherNumber?: string; voucherDate?: string; contactId?: string; contactName?: string; totalAmount?: number; currency?: string }`.

Paged (`page`), read with `for await`.

### `api.invoices.get(…)`

`GET /v1/invoices/{id}` · [docs](<https://developers.lexware.io/partner/docs/#invoices-endpoint-retrieve-an-invoice>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; version?: integer; voucherStatus?: string; voucherNumber?: string; voucherDate?: string; address?: { contactId?: string; name?: string }; totalPrice?: { currency?: string; totalNetAmount?: number; totalGrossAmount?: number } }` (or `null` on 404).

### `api.invoices.create(…)`

`POST /v1/invoices` · [docs](<https://developers.lexware.io/partner/docs/#invoices-endpoint-create-an-invoice>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `voucherDate` | body | `string` | yes |  |
| `address` | body | `{ contactId?: string; name?: string; street?: string; zip?: string; city?: string; countryCode?: string }` | yes |  |
| `lineItems` | body | `{ type: string; name: string; id?: string; description?: string; quantity?: number; unitName?: string; unitPrice?: { currency: string; taxRatePercentage: number; netAmount?: number; grossAmount?: number } }[]` | yes | quantity, unitName and unitPrice for custom, service and material items; id for service and material. |
| `totalPrice` | body | `{ currency: string }` | yes |  |
| `taxConditions` | body | `{ taxType: string }` | yes |  |
| `shippingConditions` | body | `{ shippingType: string; shippingDate?: string; shippingEndDate?: string }` | yes | shippingDate for service, serviceperiod, delivery and deliveryperiod. |
| `title` | body | `string` | no |  |
| `introduction` | body | `string` | no |  |
| `remark` | body | `string` | no |  |

Require at least one set: `address.contactId`; or `address.name` and `address.countryCode`.

Returns `{ id: string; resourceUri?: string; createdDate?: string; updatedDate?: string; version?: integer }`.

### `api.accounts.list(…)`

`GET /v1/posting-categories` · [docs](<https://developers.lexware.io/partner/docs/#posting-categories-endpoint>)

Returns `{ id: string; name?: string; type?: string; contactRequired?: boolean; splitAllowed?: boolean; groupName?: string }[]`.

### `api.bills.list(…)`

`GET /v1/voucherlist` · [docs](<https://developers.lexware.io/partner/docs/#voucherlist-endpoint>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `voucherType` | query | `"purchaseinvoice"` | yes |  |
| `voucherStatus` | query | `string` | yes | A comma-separated list of statuses (draft, open, paid, voided …), or any. |
| `size` | query | `integer` | no | Records per page: 25 by default. |

Yields `{ id: string; voucherStatus?: string; voucherNumber?: string; voucherDate?: string; contactId?: string; contactName?: string; totalAmount?: number; currency?: string }`.

Paged (`page`), read with `for await`.

### `api.bills.get(…)`

`GET /v1/vouchers/{id}` · [docs](<https://developers.lexware.io/partner/docs/#vouchers-endpoint-retrieve-a-voucher>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; type?: string; voucherStatus?: string; voucherNumber?: string; voucherDate?: string; dueDate?: string; totalGrossAmount?: number; contactName?: string }` (or `null` on 404).

### `api.items.list(…)`

`GET /v1/articles` · [docs](<https://developers.lexware.io/partner/docs/#articles-endpoint-filtering-articles>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `size` | query | `integer` | no | Records per page: 25 by default. |

Yields `{ id: string; title?: string; description?: string; type?: string; articleNumber?: string; unitName?: string; archived?: boolean }`.

Paged (`page`), read with `for await`.

## Webhook

RSA (rsa-sha512): `x-lxo-signature` is the base64 signature of the raw body; secret is SPKI PEM public key.

Webhook endpoint: `<baseUrl>/webhooks/lexware`.
