# Omnisend

Generated from [`src/catalogue/omnisend.ts`](../../src/catalogue/omnisend.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://api-docs.omnisend.com/reference/authentication>
- Import: `import { omnisend } from '0-integrations/catalogue/omnisend'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.omnisend.com/api`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `authorization` header as `Omnisend-API-Key {apiKey}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | From the API keys section of your Omnisend brand. Every key, token and integration of the brand shares its rate limit. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.segments.list(…)`

`GET /segments` · [docs](<https://api-docs.omnisend.com/reference/get_segments>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 50 by default, 1 to 250. |

Yields `{ segmentID: string; name?: string; status?: string; url?: string; createdAt?: string; updatedAt?: string }`.

Paged (`cursor`), read with `for await`.

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://api-docs.omnisend.com/reference/get_contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 100 by default, 1 to 250. |
| `email` | query | `string` | no |  |
| `segmentID` | query | `string` | no |  |
| `status` | query | `string` (`subscribed`, `unsubscribed`, `nonSubscribed`) | no | Not with tag. |
| `tag` | query | `string` | no | Not with status. |

Yields `{ id: string; email?: string; firstName?: string; lastName?: string; status?: string; tags?: string[]; createdAt?: string; updatedAt?: string }`.

Paged (`cursor`), read with `for await`.

### `api.contacts.get(…)`

`GET /contacts/{id}` · [docs](<https://api-docs.omnisend.com/reference/get_contacts-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; email?: string; firstName?: string; lastName?: string; status?: string; tags?: string[]; createdAt?: string; updatedAt?: string }` (or `null` on 404).

### `api.contacts.create(…)`

`POST /contacts` · [docs](<https://api-docs.omnisend.com/reference/post_contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `firstName` | body | `string` | no |  |
| `lastName` | body | `string` | no |  |
| `tags` | body | `string[]` | no |  |
| `identifiers` | body | `{ id: string; type: string; channels?: { email?: { status: string; statusChangedAt?: string }; sms?: { status: string; statusChangedAt?: string } }; sendWelcomeMessage?: boolean }[]` | no | Each an email or a phone (type email or phone; E.164 with its country code), its channel (email for an email, sms for a phone) subscribed, unsubscribed or nonSubscribed. The status with the latest status date is kept, and one dated earlier than the stored one is not applied; no page says more about setting subscribed on a contact who unsubscribed. sendWelcomeMessage false sends no welcome message for it (true by default, when the welcome workflow is on). |

Returns `{ id: string; email?: string; firstName?: string; lastName?: string; status?: string; tags?: string[]; createdAt?: string; updatedAt?: string }`.

### `api.contacts.update(…)`

`PATCH /contacts/{id}` · [docs](<https://api-docs.omnisend.com/reference/patch_contacts-id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes |  |
| `firstName` | body | `string` | no |  |
| `lastName` | body | `string` | no |  |
| `tags` | body | `string[]` | no |  |
| `identifiers` | body | `{ id: string; type: string; channels?: { email?: { status: string; statusChangedAt?: string }; sms?: { status: string; statusChangedAt?: string } }; sendWelcomeMessage?: boolean }[]` | no | Each an email or a phone (type email or phone; E.164 with its country code), its channel (email for an email, sms for a phone) subscribed, unsubscribed or nonSubscribed. The status with the latest status date is kept, and one dated earlier than the stored one is not applied; no page says more about setting subscribed on a contact who unsubscribed. sendWelcomeMessage false sends no welcome message for it (true by default, when the welcome workflow is on). |

Returns `{ id: string; email?: string; firstName?: string; lastName?: string; status?: string; tags?: string[]; createdAt?: string; updatedAt?: string }`.

### `api.campaigns.list(…)`

`GET /campaigns` · [docs](<https://api-docs.omnisend.com/reference/get_campaigns>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 100 by default, 1 to 250. |
| `view` | query | `"summary"` | no | summary leaves out each campaign's content and A/B test sections. |

Yields `{ id: string; name?: string; status?: string; channel?: string; type?: string; createdAt?: string; updatedAt?: string }`.

Paged (`cursor`), read with `for await`.

### `api.campaigns.get(…)`

`GET /campaigns/{id}` · [docs](<https://api-docs.omnisend.com/reference/get_campaigns-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; name?: string; status?: string; channel?: string; type?: string; createdAt?: string; updatedAt?: string }` (or `null` on 404).

### `api.events.create(…)`

`POST /events` · [docs](<https://api-docs.omnisend.com/reference/post_events>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `eventName` | body | `string` | yes |  |
| `origin` | body | `string` | yes | api for your own store; an app sets its own name. |
| `contact` | body | `{ id?: string; email?: string; phone?: string }` | yes | Created or updated from what is given here. |
| `properties` | body | `unknown` | no |  |
| `eventTime` | body | `string` | no | ISO 8601; now by default. |
| `eventVersion` | body | `string` | no | Only for a recommended event, its documented version; leave it out for a custom event. |
| `eventID` | body | `string` | no | A UUID; with eventTime it dedupes historical events, not real-time ones. |

Require at least one set: `contact.id`; or `contact.email`; or `contact.phone`.

Returns provider response as-is (or `null` when empty).
