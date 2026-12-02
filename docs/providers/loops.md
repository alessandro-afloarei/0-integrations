# Loops

Generated from [`src/catalogue/loops.ts`](../../src/catalogue/loops.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `loops`, imported from `0-integrations/catalogue/loops`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://loops.so/docs/api-reference/intro
- Base URL: `https://app.loops.so/api`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | From Settings, API in Loops; it is shown once. |

```ts
import { loops } from '0-integrations/catalogue/loops';

// In integrations({ ... }):
entries: [loops],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/loops.
const api = await app.open(loops, connectionId, owner);
const answer = await api?.lists.list();
```

## Operations

A key ending in `?` may be missing or null.

### `lists.list`

`GET /v1/lists` · [docs](https://loops.so/docs/api-reference/list-mailing-lists)

Returns a list, each an object with `id` (a string), `name` (a string), `description?` (a string), `isPublic` (a boolean).

### `contacts.get`

`GET /v1/contacts/find` · [docs](https://loops.so/docs/api-reference/find-contact)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no | Not with userId. |
| `userId` | query | a string | no | Not with email. |

Give every argument of at least one set: `email`; or `userId`.

Returns a list, each an object with `id` (a string), `email?` (a string), `firstName?` (a string), `lastName?` (a string), `subscribed?` (a boolean), `userGroup?` (a string), `userId?` (a string), `optInStatus?` (a string).

### `contacts.create`

`POST /v1/contacts/create` · [docs](https://loops.so/docs/api-reference/create-contact)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | a string | yes |  |
| `userId` | body | a string | no |  |
| `firstName` | body | a string | no |  |
| `lastName` | body | a string | no |  |
| `subscribed` | body | a boolean | no | Whether the contact gets campaign and workflow emails; new contacts are subscribed. On an update false unsubscribes and true re-subscribes one who unsubscribed; leave it out otherwise. |
| `userGroup` | body | a string | no |  |
| `source` | body | a string | no | API by default. |
| `mailingLists` | body | any JSON value | no | Mailing list ids, each true to add the contact or false to remove it. |

Returns an object with `success` (a boolean), `id` (a string).

### `contacts.update`

`PUT /v1/contacts/update` · [docs](https://loops.so/docs/api-reference/update-contact)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | a string | no |  |
| `userId` | body | a string | no |  |
| `firstName` | body | a string | no |  |
| `lastName` | body | a string | no |  |
| `subscribed` | body | a boolean | no | Whether the contact gets campaign and workflow emails; new contacts are subscribed. On an update false unsubscribes and true re-subscribes one who unsubscribed; leave it out otherwise. |
| `userGroup` | body | a string | no |  |
| `source` | body | a string | no | API by default. |
| `mailingLists` | body | any JSON value | no | Mailing list ids, each true to add the contact or false to remove it. |

Give every argument of at least one set: `email`; or `userId`.

Returns an object with `success` (a boolean), `id` (a string).

### `campaigns.list`

`GET /v1/campaigns` · [docs](https://loops.so/docs/api-reference/list-campaigns)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `perPage` | query | a string | no | 10 to 50, 20 by default. |
| `campaignGroupId` | query | a string | no |  |

Returns an object with `data` (a list, each an object with `id` (a string), `url` (a string), `name` (a string), `status` (a string), `createdAt` (a string), `updatedAt` (a string), `emailMessageId?` (a string), `mailingListId?` (a string)).

Paged (`cursor`): a walk reads the records at `data`.

### `campaigns.get`

`GET /v1/campaigns/{campaignId}` · [docs](https://loops.so/docs/api-reference/get-campaign)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `campaignId` | path | a string | yes |  |

Returns an object with `id` (a string), `url` (a string), `name` (a string), `status` (a string), `createdAt` (a string), `updatedAt` (a string), `emailMessageId?` (a string), `mailingListId?` (a string), or null when it is not found.

### `campaigns.create`

`POST /v1/campaigns` · [docs](https://loops.so/docs/api-reference/create-campaign)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | a string | yes |  |
| `mailingListId` | body | a string, or null | no |  |
| `audienceSegmentId` | body | a string, or null | no |  |
| `campaignGroupId` | body | a string | no |  |

Returns an object with `id` (a string), `url` (a string), `name` (a string), `status` (a string), `createdAt` (a string), `updatedAt` (a string), `emailMessageId?` (a string), `mailingListId?` (a string).

### `events.create`

`POST /v1/events/send` · [docs](https://loops.so/docs/api-reference/send-event)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `eventName` | body | a string | yes |  |
| `email` | body | a string | no |  |
| `userId` | body | a string | no |  |
| `eventProperties` | body | any JSON value | no |  |
| `mailingLists` | body | any JSON value | no | Mailing list ids, each true to add the contact or false to remove it. |
| `idempotency-key` | header | a string | no | Up to 100 characters, unique per request, to avoid duplicate emails. |

Give every argument of at least one set: `email`; or `userId`.

Returns an object with `success` (a boolean).

## Webhook

Standard Webhooks: the secret base64, after an optional `whsec_`.
Each delivery is deduped on the `webhook-id` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/loops` once `webhooks: { secrets: { loops: secret } }` holds the secret.
