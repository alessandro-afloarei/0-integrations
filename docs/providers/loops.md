# Loops

Generated from [`src/catalogue/loops.ts`](../../src/catalogue/loops.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://loops.so/docs/api-reference/intro>
- Import: `import { loops } from '0-integrations/catalogue/loops'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://app.loops.so/api`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | From Settings, API in Loops; it is shown once. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.lists.list(…)`

`GET /v1/lists` · [docs](<https://loops.so/docs/api-reference/list-mailing-lists>)

Returns `{ id: string; name: string; description?: string; isPublic: boolean }[]`.

### `api.contacts.get(…)`

`GET /v1/contacts/find` · [docs](<https://loops.so/docs/api-reference/find-contact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | `string` | no | Not with userId. |
| `userId` | query | `string` | no | Not with email. |

Require at least one set: `email`; or `userId`.

Returns `{ id: string; email?: string; firstName?: string; lastName?: string; subscribed?: boolean; userGroup?: string; userId?: string; optInStatus?: string }[]`.

### `api.contacts.create(…)`

`POST /v1/contacts/create` · [docs](<https://loops.so/docs/api-reference/create-contact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | `string` | yes |  |
| `userId` | body | `string` | no |  |
| `firstName` | body | `string` | no |  |
| `lastName` | body | `string` | no |  |
| `subscribed` | body | `boolean` | no | Whether the contact gets campaign and workflow emails; new contacts are subscribed. On an update false unsubscribes and true re-subscribes one who unsubscribed; leave it out otherwise. |
| `userGroup` | body | `string` | no |  |
| `source` | body | `string` | no | API by default. |
| `mailingLists` | body | `unknown` | no | Mailing list ids, each true to add the contact or false to remove it. |

Returns `{ success: boolean; id: string }`.

### `api.contacts.update(…)`

`PUT /v1/contacts/update` · [docs](<https://loops.so/docs/api-reference/update-contact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | `string` | no |  |
| `userId` | body | `string` | no |  |
| `firstName` | body | `string` | no |  |
| `lastName` | body | `string` | no |  |
| `subscribed` | body | `boolean` | no | Whether the contact gets campaign and workflow emails; new contacts are subscribed. On an update false unsubscribes and true re-subscribes one who unsubscribed; leave it out otherwise. |
| `userGroup` | body | `string` | no |  |
| `source` | body | `string` | no | API by default. |
| `mailingLists` | body | `unknown` | no | Mailing list ids, each true to add the contact or false to remove it. |

Require at least one set: `email`; or `userId`.

Returns `{ success: boolean; id: string }`.

### `api.campaigns.list(…)`

`GET /v1/campaigns` · [docs](<https://loops.so/docs/api-reference/list-campaigns>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `perPage` | query | `string` | no | 10 to 50, 20 by default. |
| `campaignGroupId` | query | `string` | no |  |

Yields `{ id: string; url: string; name: string; status: string; createdAt: string; updatedAt: string; emailMessageId?: string; mailingListId?: string }`.

Paged (`cursor`), read with `for await`.

### `api.campaigns.get(…)`

`GET /v1/campaigns/{campaignId}` · [docs](<https://loops.so/docs/api-reference/get-campaign>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `campaignId` | path | `string` | yes |

Returns `{ id: string; url: string; name: string; status: string; createdAt: string; updatedAt: string; emailMessageId?: string; mailingListId?: string }` (or `null` on 404).

### `api.campaigns.create(…)`

`POST /v1/campaigns` · [docs](<https://loops.so/docs/api-reference/create-campaign>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `name` | body | `string` | yes |
| `mailingListId` | body | `string` or `null` | no |
| `audienceSegmentId` | body | `string` or `null` | no |
| `campaignGroupId` | body | `string` | no |

Returns `{ id: string; url: string; name: string; status: string; createdAt: string; updatedAt: string; emailMessageId?: string; mailingListId?: string }`.

### `api.events.create(…)`

`POST /v1/events/send` · [docs](<https://loops.so/docs/api-reference/send-event>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `eventName` | body | `string` | yes |  |
| `email` | body | `string` | no |  |
| `userId` | body | `string` | no |  |
| `eventProperties` | body | `unknown` | no |  |
| `mailingLists` | body | `unknown` | no | Mailing list ids, each true to add the contact or false to remove it. |
| `idempotency-key` | header | `string` | no | Up to 100 characters, unique per request, to avoid duplicate emails. |

Require at least one set: `email`; or `userId`.

Returns `{ success: boolean }`.

Takes an [`idempotencyKey`](../modules/client.md#a-write-that-is-made-once) of up to 100 characters, sent as `idempotency-key`.

## Webhook

Standard Webhooks: base64 secret (optional `whsec_` prefix).
Deduped on `webhook-id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/loops`.
