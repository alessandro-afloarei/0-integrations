# SimpleTexting

Generated from [`src/catalogue/simpletexting.ts`](../../src/catalogue/simpletexting.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `simpletexting`, imported from `0-integrations/catalogue/simpletexting`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://api-doc.simpletexting.com/#section/Authentication
- Base URL: `https://api-app2.simpletexting.com/v2`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API token | the person, secret |  |  | For your own SimpleTexting account: its API terms bar distributing or sublicensing API access to third parties. Shown under Integrations, API & Webhooks (Developer Tools); older help pages place it under Settings, API, which only account owners and managers open. SimpleTexting's API is by approval only and for paid plans (a free account may ask for testing access): an account with no token asks SimpleTexting support for access, with a complete user profile (contact number, time zone, physical address, website), a description of its use case and a written acceptance of SimpleTexting's terms, and its compliance team usually reviews it within 1 to 2 business days (https://simpletexting.com/api/). The token is the account's one API key: besides these reads it reads the account's messages, sends texts and campaigns, which spend the account's credits, adds, changes and deletes contacts and lists, uploads and deletes media and manages webhooks. It also signs the account's webhooks. |

```ts
import { simpletexting } from '0-integrations/catalogue/simpletexting';

// In integrations({ ... }):
entries: [simpletexting],

// The person's form posts { secret: { apiToken } } to https://app.example.com/api/integrations/connect/simpletexting.
const api = await app.open(simpletexting, connectionId, owner);
const answer = await api?.contactLists.list();
```

## Operations

A key ending in `?` may be missing or null.

### `contactLists.list`

`GET /api/contact-lists` · [docs](https://api-doc.simpletexting.com/#operation/getLists)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `size` | query | an integer | no | Results a page: 50 by default, at most 500. |

Returns an object with `content` (a list, each an object with `listId` (a string), `name?` (a string), `description?` (a string), `totalContactsCount?` (an integer), `activeContactsCount?` (an integer), `created?` (a string), `updated?` (a string)).

Paged (`page`): a walk reads the records at `content`.

### `contacts.list`

`GET /api/contacts` · [docs](https://api-doc.simpletexting.com/#operation/getContacts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `size` | query | an integer | no | Results a page: 50 by default, at most 500. |

Returns an object with `content` (a list, each an object with `contactId` (a string), `contactPhone` (a string), `firstName?` (a string), `lastName?` (a string), `email?` (a string), `subscriptionStatus?` (a string), `created?` (a string), `updated?` (a string)).

Paged (`page`): a walk reads the records at `content`.

### `contacts.get`

`GET /api/contacts/{contactIdOrNumber}` · [docs](https://api-doc.simpletexting.com/#operation/getContact)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contactIdOrNumber` | path | a string | yes | The contact's phone number (preferred) or its id in hexadecimal. |

Returns an object with `contactId` (a string), `contactPhone` (a string), `firstName?` (a string), `lastName?` (a string), `email?` (a string), `subscriptionStatus?` (a string), `created?` (a string), `updated?` (a string).

### `campaigns.list`

`GET /api/campaigns` · [docs](https://api-doc.simpletexting.com/#operation/getCampaigns)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `size` | query | an integer | no | Results a page: 50 by default, at most 500. |
| `type` | query | a string, one of `ALL`, `IMMEDIATELY`, `SCHEDULED`, `RECURRING`, `RECURRING_SCHEDULED` | no | Without it, only immediate campaigns are listed; ALL lists every type. |

Returns an object with `content` (a list, each an object with `campaignId` (a string), `title` (a string), `state` (a string), `type?` (a string), `created?` (a string), `modified?` (a string), `started?` (a string), `finished?` (a string)).

Paged (`page`): a walk reads the records at `content`.

### `campaigns.get`

`GET /api/campaigns/{campaignId}` · [docs](https://api-doc.simpletexting.com/#operation/getCampaign)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `campaignId` | path | a string | yes | The campaign's id in hexadecimal. |

Returns an object with `campaignId` (a string), `title` (a string), `state` (a string), `type?` (a string), `created?` (a string), `modified?` (a string), `started?` (a string), `finished?` (a string).

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-hub-signature-256` header after `sha256=`.
Each delivery is deduped on `reportId`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/simpletexting` once `webhooks: { secrets: { simpletexting: secret } }` holds the secret.
