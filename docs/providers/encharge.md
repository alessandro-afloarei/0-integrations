# Encharge

Generated from [`src/catalogue/encharge.ts`](../../src/catalogue/encharge.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://app-encharge-resources.s3.amazonaws.com/redoc.html#tag/Authentication>
- Import: `import { encharge } from '0-integrations/catalogue/encharge'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.encharge.io/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `x-encharge-token` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | For your own Encharge account: Encharge asks an app that others use to sign in with OAuth 2, which this connection does not offer. Find it under Account, Info. It reaches everything in your account, sending broadcasts and transactional emails and deleting people included. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.segments.list(…)`

`GET /segments` · [docs](<https://app-encharge-resources.s3.amazonaws.com/redoc.html#tag/Segments/operation/GetSegments>)

Returns `{ segments: { id: number; name: string; objectName: string; color: string }[] }`.

### `api.people.list(…)`

`GET /people/all` · [docs](<https://app-encharge-resources.s3.amazonaws.com/redoc.html#tag/People/operation/GetAllPeople>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `number` | no | People a page, 100 by default. |
| `order` | query | `string` (`asc`, `desc`) | no |  |

Yields `{ id: string; email?: string; userId?: string; name?: string; firstName?: string; lastName?: string }`.

Paged (`offset`), read with `for await`.

### `api.people.get(…)`

`GET /people` · [docs](<https://app-encharge-resources.s3.amazonaws.com/redoc.html#tag/People/operation/GetSpecificPeople>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `people[0][email]` | query | `string` | no | The person's email address. |
| `people[0][userId]` | query | `string` | no | The person's user id. |
| `people[0][id]` | query | `string` | no | The person's Encharge id. |
| `includeArchived` | query | `boolean` | no | Archived people are left out unless true. |

Require at least one set: `people[0][email]`; or `people[0][userId]`; or `people[0][id]`.

Returns `{ users: { id: string; email?: string; userId?: string; name?: string; firstName?: string; lastName?: string }[] }`.

### `api.people.create(…)`

`POST /people` · [docs](<https://app-encharge-resources.s3.amazonaws.com/redoc.html#tag/People/operation/CreateUpdatePeople>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `people` | whole body | `unknown[]` | yes | People objects to create or update (email, userId, id, name, firstName, lastName, trackingConsent, and custom fields). |

Returns `{ users: unknown[] }`.
