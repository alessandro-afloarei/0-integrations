# Lexware Office

Generated from [`src/catalogue/lexware.ts`](../../src/catalogue/lexware.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `lexware`, imported from `0-integrations/catalogue/lexware`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.lexware.io/partner/docs/
- Base URL: `https://api.lexware.io`

## Sign-in

### OAuth 2

The person consents at `https://app.lexware.de/oauth2/authorize`; the code is exchanged at `https://app.lexware.de/oauth2/token`.

- Scopes asked: `profile.read`, `contacts.read`, `contacts.write`, `invoices.read`, `invoices.write`, `voucherlist.read`, `vouchers.read`, `articles.read`.
- Refresh: a grant with a refresh token is refreshed at `https://app.lexware.de/oauth2/token`.
- Revoke: RFC 7009 at `https://app.lexware.de/oauth2/revoke`, the refresh token.

```ts
import { lexware } from '0-integrations/catalogue/lexware';

// In integrations({ ... }):
entries: [lexware],
oauth: { lexware: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/lexware; the person starts with a form posted to https://app.example.com/api/integrations/connect/lexware.
const api = await app.open(lexware, connectionId, owner);
const answer = await api?.contacts.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Lexware Office account: the private API key from https://app.lexware.de/addons/public-api. An app for other accounts connects with OAuth 2: the API terms forbid asking for another licensee's key. |

```ts
import { lexware } from '0-integrations/catalogue/lexware';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(lexware, 'key')],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/lexware.
const api = await app.open(lexware, connectionId, owner);
const answer = await api?.contacts.list();
```

## Operations

A key ending in `?` may be missing or null.

### `contacts.list`

`GET /v1/contacts` · [docs](https://developers.lexware.io/partner/docs/#contacts-endpoint-filtering-contacts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `size` | query | an integer | no | Records per page: 25 by default. |
| `email` | query | a string | no |  |
| `name` | query | a string | no |  |
| `customer` | query | a boolean | no |  |
| `vendor` | query | a boolean | no |  |

Returns an object with `content` (a list, each an object with `id` (a string), `version?` (an integer), `roles?` (an object with `customer?` (an object with `number?` (an integer)), `vendor?` (an object with `number?` (an integer))), `company?` (an object with `name?` (a string)), `person?` (an object with `firstName?` (a string), `lastName?` (a string)), `note?` (a string), `archived?` (a boolean)).

Paged (`page`): a walk reads the records at `content`.

### `contacts.get`

`GET /v1/contacts/{id}` · [docs](https://developers.lexware.io/partner/docs/#contacts-endpoint-retrieve-a-contact)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `version?` (an integer), `roles?` (an object with `customer?` (an object with `number?` (an integer)), `vendor?` (an object with `number?` (an integer))), `company?` (an object with `name?` (a string)), `person?` (an object with `firstName?` (a string), `lastName?` (a string)), `note?` (a string), `archived?` (a boolean), or null when it is not found.

### `contacts.create`

`POST /v1/contacts` · [docs](https://developers.lexware.io/partner/docs/#contacts-endpoint-create-a-contact)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `version` | body | an integer | yes | Set to 0. |
| `roles` | body | an object with `customer?` (an object with ), `vendor?` (an object with ) | yes | Each role an empty object. |
| `company` | body | an object with `name` (a string), `taxNumber?` (a string), `vatRegistrationId?` (a string) | no | A company contact: no person beside it. |
| `person` | body | an object with `lastName` (a string), `firstName?` (a string), `salutation?` (a string) | no | A private person: no company beside it. |
| `addresses` | body | an object with `billing?` (a list, each an object with `countryCode` (a string), `supplement?` (a string), `street?` (a string), `zip?` (a string), `city?` (a string)), `shipping?` (a list, each an object with `countryCode` (a string), `supplement?` (a string), `street?` (a string), `zip?` (a string), `city?` (a string)) | no | At most one of each. |
| `emailAddresses` | body | an object with `business?` (a list, each a string), `office?` (a list, each a string), `private?` (a list, each a string), `other?` (a list, each a string) | no |  |
| `phoneNumbers` | body | an object with `business?` (a list, each a string), `office?` (a list, each a string), `mobile?` (a list, each a string), `private?` (a list, each a string) | no |  |
| `note` | body | a string | no |  |

Give every argument of at least one set: `company` and `roles.customer`; or `company` and `roles.vendor`; or `person` and `roles.customer`; or `person` and `roles.vendor`.

Returns an object with `id` (a string), `resourceUri?` (a string), `createdDate?` (a string), `updatedDate?` (a string), `version?` (an integer).

### `invoices.list`

`GET /v1/voucherlist` · [docs](https://developers.lexware.io/partner/docs/#voucherlist-endpoint)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `voucherType` | query | `invoice` | yes |  |
| `voucherStatus` | query | a string | yes | A comma-separated list of statuses (draft, open, paid, voided …), or any. |
| `size` | query | an integer | no | Records per page: 25 by default. |

Returns an object with `content` (a list, each an object with `id` (a string), `voucherStatus?` (a string), `voucherNumber?` (a string), `voucherDate?` (a string), `contactId?` (a string), `contactName?` (a string), `totalAmount?` (a number), `currency?` (a string)).

Paged (`page`): a walk reads the records at `content`.

### `invoices.get`

`GET /v1/invoices/{id}` · [docs](https://developers.lexware.io/partner/docs/#invoices-endpoint-retrieve-an-invoice)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `version?` (an integer), `voucherStatus?` (a string), `voucherNumber?` (a string), `voucherDate?` (a string), `address?` (an object with `contactId?` (a string), `name?` (a string)), `totalPrice?` (an object with `currency?` (a string), `totalNetAmount?` (a number), `totalGrossAmount?` (a number)), or null when it is not found.

### `invoices.create`

`POST /v1/invoices` · [docs](https://developers.lexware.io/partner/docs/#invoices-endpoint-create-an-invoice)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `voucherDate` | body | a string | yes |  |
| `address` | body | an object with `contactId?` (a string), `name?` (a string), `street?` (a string), `zip?` (a string), `city?` (a string), `countryCode?` (a string) | yes |  |
| `lineItems` | body | a list, each an object with `type` (a string), `name` (a string), `id?` (a string), `description?` (a string), `quantity?` (a number), `unitName?` (a string), `unitPrice?` (an object with `currency` (a string), `taxRatePercentage` (a number), `netAmount?` (a number), `grossAmount?` (a number)) | yes | quantity, unitName and unitPrice for custom, service and material items; id for service and material. |
| `totalPrice` | body | an object with `currency` (a string) | yes |  |
| `taxConditions` | body | an object with `taxType` (a string) | yes |  |
| `shippingConditions` | body | an object with `shippingType` (a string), `shippingDate?` (a string), `shippingEndDate?` (a string) | yes | shippingDate for service, serviceperiod, delivery and deliveryperiod. |
| `title` | body | a string | no |  |
| `introduction` | body | a string | no |  |
| `remark` | body | a string | no |  |

Give every argument of at least one set: `address.contactId`; or `address.name` and `address.countryCode`.

Returns an object with `id` (a string), `resourceUri?` (a string), `createdDate?` (a string), `updatedDate?` (a string), `version?` (an integer).

### `accounts.list`

`GET /v1/posting-categories` · [docs](https://developers.lexware.io/partner/docs/#posting-categories-endpoint)

Returns a list, each an object with `id` (a string), `name?` (a string), `type?` (a string), `contactRequired?` (a boolean), `splitAllowed?` (a boolean), `groupName?` (a string).

### `bills.list`

`GET /v1/voucherlist` · [docs](https://developers.lexware.io/partner/docs/#voucherlist-endpoint)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `voucherType` | query | `purchaseinvoice` | yes |  |
| `voucherStatus` | query | a string | yes | A comma-separated list of statuses (draft, open, paid, voided …), or any. |
| `size` | query | an integer | no | Records per page: 25 by default. |

Returns an object with `content` (a list, each an object with `id` (a string), `voucherStatus?` (a string), `voucherNumber?` (a string), `voucherDate?` (a string), `contactId?` (a string), `contactName?` (a string), `totalAmount?` (a number), `currency?` (a string)).

Paged (`page`): a walk reads the records at `content`.

### `bills.get`

`GET /v1/vouchers/{id}` · [docs](https://developers.lexware.io/partner/docs/#vouchers-endpoint-retrieve-a-voucher)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `type?` (a string), `voucherStatus?` (a string), `voucherNumber?` (a string), `voucherDate?` (a string), `dueDate?` (a string), `totalGrossAmount?` (a number), `contactName?` (a string), or null when it is not found.

### `items.list`

`GET /v1/articles` · [docs](https://developers.lexware.io/partner/docs/#articles-endpoint-filtering-articles)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `size` | query | an integer | no | Records per page: 25 by default. |

Returns an object with `content` (a list, each an object with `id` (a string), `title?` (a string), `description?` (a string), `type?` (a string), `articleNumber?` (a string), `unitName?` (a string), `archived?` (a boolean)).

Paged (`page`): a walk reads the records at `content`.

## Webhook

RSA (rsa-sha512): the `x-lxo-signature` header is the base64 signature of the raw body, the secret the provider's public key.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/lexware` once `webhooks: { secrets: { lexware: secret } }` holds the secret.
