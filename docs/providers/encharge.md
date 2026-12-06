# Encharge

Generated from [`src/catalogue/encharge.ts`](../../src/catalogue/encharge.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://app-encharge-resources.s3.amazonaws.com/redoc.html#tag/Authentication>
- Id: `encharge`, imported from `0-integrations/catalogue/encharge`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.encharge.io/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call in the `x-encharge-token` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Encharge account: Encharge asks an app that others use to sign in with OAuth 2, which this connection does not offer. Find it under Account, Info. It reaches everything in your account, sending broadcasts and transactional emails and deleting people included. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.segments.list(…)`

`GET /segments` · [docs](<https://app-encharge-resources.s3.amazonaws.com/redoc.html#tag/Segments/operation/GetSegments>)

Returns an object with `segments` (a list, each an object with `id` (a number), `name` (a string), `objectName` (a string), `color` (a string)).

### `api.people.list(…)`

`GET /people/all` · [docs](<https://app-encharge-resources.s3.amazonaws.com/redoc.html#tag/People/operation/GetAllPeople>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | a number | no | People a page, 100 by default. |
| `order` | query | a string, one of `asc`, `desc` | no |  |

Yields each record: an object with `id` (a string), `email?` (a string), `userId?` (a string), `name?` (a string), `firstName?` (a string), `lastName?` (a string).

Paged (`offset`), read with `for await`.

### `api.people.get(…)`

`GET /people` · [docs](<https://app-encharge-resources.s3.amazonaws.com/redoc.html#tag/People/operation/GetSpecificPeople>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `people[0][email]` | query | a string | no | The person's email address. |
| `people[0][userId]` | query | a string | no | The person's user id. |
| `people[0][id]` | query | a string | no | The person's Encharge id. |
| `includeArchived` | query | a boolean | no | Archived people are left out unless true. |

Give every argument of at least one set: `people[0][email]`; or `people[0][userId]`; or `people[0][id]`.

Returns an object with `users` (a list, each an object with `id` (a string), `email?` (a string), `userId?` (a string), `name?` (a string), `firstName?` (a string), `lastName?` (a string)).

### `api.people.create(…)`

`POST /people` · [docs](<https://app-encharge-resources.s3.amazonaws.com/redoc.html#tag/People/operation/CreateUpdatePeople>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `people` | whole body | a list, each any JSON value | yes | People objects to create or update (email, userId, id, name, firstName, lastName, trackingConsent, and custom fields). |

Returns an object with `users` (a list, each any JSON value).
