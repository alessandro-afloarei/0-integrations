# SimpleTexting

Generated from [`src/catalogue/simpletexting.ts`](../../src/catalogue/simpletexting.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://api-doc.simpletexting.com/#section/Authentication>
- Import: `import { simpletexting } from '0-integrations/catalogue/simpletexting'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api-app2.simpletexting.com/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiToken` | API token | the user, secret | For your own SimpleTexting account: its API terms bar distributing or sublicensing API access to third parties. Shown under Integrations, API \& Webhooks (Developer Tools); older help pages place it under Settings, API, which only account owners and managers open. SimpleTexting's API is by approval only and for paid plans (a free account may ask for testing access): an account with no token asks SimpleTexting support for access, with a complete user profile (contact number, time zone, physical address, website), a description of its use case and a written acceptance of SimpleTexting's terms, and its compliance team usually reviews it within 1 to 2 business days (https://simpletexting.com/api/). The token is the account's one API key: besides these reads it reads the account's messages, sends texts and campaigns, which spend the account's credits, adds, changes and deletes contacts and lists, uploads and deletes media and manages webhooks. It also signs the account's webhooks. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.contactLists.list(…)`

`GET /api/contact-lists` · [docs](<https://api-doc.simpletexting.com/#operation/getLists>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `size` | query | `integer` | no | Results a page: 50 by default, at most 500. |

Yields `{ listId: string; name?: string; description?: string; totalContactsCount?: integer; activeContactsCount?: integer; created?: string; updated?: string }`.

Paged (`page`), read with `for await`.

### `api.contacts.list(…)`

`GET /api/contacts` · [docs](<https://api-doc.simpletexting.com/#operation/getContacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `size` | query | `integer` | no | Results a page: 50 by default, at most 500. |

Yields `{ contactId: string; contactPhone: string; firstName?: string; lastName?: string; email?: string; subscriptionStatus?: string; created?: string; updated?: string }`.

Paged (`page`), read with `for await`.

### `api.contacts.get(…)`

`GET /api/contacts/{contactIdOrNumber}` · [docs](<https://api-doc.simpletexting.com/#operation/getContact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contactIdOrNumber` | path | `string` | yes | The contact's phone number (preferred) or its id in hexadecimal. |

Returns `{ contactId: string; contactPhone: string; firstName?: string; lastName?: string; email?: string; subscriptionStatus?: string; created?: string; updated?: string }`.

### `api.campaigns.list(…)`

`GET /api/campaigns` · [docs](<https://api-doc.simpletexting.com/#operation/getCampaigns>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `size` | query | `integer` | no | Results a page: 50 by default, at most 500. |
| `type` | query | `string` (`ALL`, `IMMEDIATELY`, `SCHEDULED`, `RECURRING`, `RECURRING_SCHEDULED`) | no | Without it, only immediate campaigns are listed; ALL lists every type. |

Yields `{ campaignId: string; title: string; state: string; type?: string; created?: string; modified?: string; started?: string; finished?: string }`.

Paged (`page`), read with `for await`.

### `api.campaigns.get(…)`

`GET /api/campaigns/{campaignId}` · [docs](<https://api-doc.simpletexting.com/#operation/getCampaign>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `campaignId` | path | `string` | yes | The campaign's id in hexadecimal. |

Returns `{ campaignId: string; title: string; state: string; type?: string; created?: string; modified?: string; started?: string; finished?: string }`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-hub-signature-256` after `sha256=`.
Deduped on body `reportId`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/simpletexting`.
