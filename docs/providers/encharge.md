# Encharge

Generated from [`src/catalogue/encharge.ts`](../../src/catalogue/encharge.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `encharge`, imported from `0-integrations/catalogue/encharge`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://app-encharge-resources.s3.amazonaws.com/redoc.html#tag/Authentication
- Base URL: `https://api.encharge.io/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Encharge account: Encharge asks an app that others use to sign in with OAuth 2, which this connection does not offer. Find it under Account, Info. It reaches everything in your account, sending broadcasts and transactional emails and deleting people included. |

```ts
import { encharge } from '0-integrations/catalogue/encharge';

// In integrations({ ... }):
entries: [encharge],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/encharge.
const api = await app.open(encharge, connectionId, owner);
const answer = await api?.segments.list();
```

## Operations

A key ending in `?` may be missing or null.

### `segments.list`

`GET /segments` · [docs](https://app-encharge-resources.s3.amazonaws.com/redoc.html#tag/Segments/operation/GetSegments)

Returns an object with `segments` (a list, each an object with `id` (a number), `name` (a string), `objectName` (a string), `color` (a string)).

### `people.list`

`GET /people/all` · [docs](https://app-encharge-resources.s3.amazonaws.com/redoc.html#tag/People/operation/GetAllPeople)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | a number | no | People a page, 100 by default. |
| `order` | query | a string, one of `asc`, `desc` | no |  |

Returns an object with `people` (a list, each an object with `id` (a string), `email?` (a string), `userId?` (a string), `name?` (a string), `firstName?` (a string), `lastName?` (a string)).

Paged (`offset`): a walk reads the records at `people`.

### `people.get`

`GET /people` · [docs](https://app-encharge-resources.s3.amazonaws.com/redoc.html#tag/People/operation/GetSpecificPeople)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `people[0][email]` | query | a string | no | The person's email address. |
| `people[0][userId]` | query | a string | no | The person's user id. |
| `people[0][id]` | query | a string | no | The person's Encharge id. |
| `includeArchived` | query | a boolean | no | Archived people are left out unless true. |

Give every argument of at least one set: `people[0][email]`; or `people[0][userId]`; or `people[0][id]`.

Returns an object with `users` (a list, each an object with `id` (a string), `email?` (a string), `userId?` (a string), `name?` (a string), `firstName?` (a string), `lastName?` (a string)).
