# Iterable

Generated from [`src/catalogue/iterable.ts`](../../src/catalogue/iterable.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `iterable`, imported from `0-integrations/catalogue/iterable`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://api.iterable.com/api/docs
- Base URL: `https://{apiHost}`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Data center | the person | `api.iterable.com` | `api.iterable.com`, `api.eu.iterable.com` | Where the project is hosted: api.iterable.com in the US, api.eu.iterable.com in the EU. |
| `apiKey` | API key | the person, secret |  |  | A Server-side API key of the project (a Read-only key reads lists and campaigns but cannot get or write users), not a key that requires a JWT Authorization header. The key reads the project's lists to sign in. |

```ts
import { iterable } from '0-integrations/catalogue/iterable';

// In integrations({ ... }):
entries: [iterable],

// The person's form posts { secret: { apiKey }, values: { apiHost } } to https://app.example.com/api/integrations/connect/iterable.
const api = await app.open(iterable, connectionId, owner);
const answer = await api?.lists.list();
```

## Operations

A key ending in `?` may be missing or null.

### `lists.list`

`GET /api/lists` · [docs](https://api.iterable.com/api-docs)

Returns an object with `lists` (a list, each an object with `id` (an integer), `name?` (a string), `listType?` (a string), `description?` (a string), `createdAt?` (an integer)).

### `users.get`

`GET /api/users/{email}` · [docs](https://api.iterable.com/api-docs)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | path | a string | yes | The user's email address. |

Returns an object with `user?` (an object with `email` (a string), `userId?` (a string), `dataFields?` (any JSON value)).

### `users.create`

`POST /api/users/update` · [docs](https://api.iterable.com/api-docs)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | a string | no |  |
| `userId` | body | a string | no |  |
| `dataFields` | body | any JSON value | no | The data stored on the user profile; merged, so missing fields are kept. |
| `mergeNestedObjects` | body | a boolean | no |  |
| `preferUserId` | body | a boolean | no | Creates a user whose new userId the request names (email-based projects). |

Give every argument of at least one set: `email`; or `userId`.

Returns an object with `code` (a string), `msg` (a string).

### `subscriptions.create`

`POST /api/lists/subscribe` · [docs](https://api.iterable.com/api-docs)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `listId` | body | an integer | yes |  |
| `subscribers` | body | a list, each an object with `email?` (a string), `userId?` (a string), `dataFields?` (any JSON value) | yes | Each subscriber names an email or a userId, as the project identifies users; no page says whether this re-subscribes a person who unsubscribed. |
| `updateExistingUsersOnly` | body | a boolean | no | true skips users who do not exist yet (userID-based and hybrid projects). |

Returns an object with `successCount` (an integer), `failCount` (an integer).

### `events.create`

`POST /api/events/track` · [docs](https://api.iterable.com/api-docs)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `eventName` | body | a string | yes |  |
| `email` | body | a string | no |  |
| `userId` | body | a string | no |  |
| `dataFields` | body | any JSON value | no |  |
| `createdAt` | body | an integer | no | When the event happened, a Unix timestamp; the time received by default. |
| `id` | body | a string | no | An event of that id is updated. |

Give every argument of at least one set: `email`; or `userId`.

Returns an object with `code` (a string), `msg` (a string).

### `campaigns.list`

`GET /api/campaigns` · [docs](https://api.iterable.com/api-docs)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | an integer | yes | Campaigns a page, at most 1000. It turns paging on: a project may answer every campaign without it. |
| `sort` | query | a string | no | id, name, createdAt, updatedAt or startAt, - first for descending. |

Returns an object with `campaigns` (a list, each an object with `id` (a number), `name?` (a string), `campaignState?` (a string), `type?` (a string), `messageMedium?` (a string), `createdAt?` (an integer), `updatedAt?` (an integer), `startAt?` (an integer)).

Paged (`page`): a walk reads the records at `campaigns`.

### `campaigns.get`

`GET /api/campaigns/{id}` · [docs](https://api.iterable.com/api-docs)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `id` (a number), `name?` (a string), `campaignState?` (a string), `type?` (a string), `messageMedium?` (a string), `createdAt?` (an integer), `updatedAt?` (an integer), `startAt?` (an integer), or null when it is not found.

### `campaigns.create`

`POST /api/campaigns/create` · [docs](https://api.iterable.com/api-docs)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | a string | yes |  |
| `templateId` | body | a number | yes | The campaign gets a copy of this template. |
| `listIds` | body | a list, each an integer | yes | The lists the campaign is for (a blast campaign). |
| `scheduleSend` | body | `false` | yes | false: the campaign is created without being scheduled. |
| `suppressionListIds` | body | a list, each an integer | no | Global suppression lists are not added on their own. |

Returns an object with `campaignId` (a number).

## Webhook

The `authorization` header is the secret itself.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/iterable` once `webhooks: { secrets: { iterable: secret } }` holds the secret.
