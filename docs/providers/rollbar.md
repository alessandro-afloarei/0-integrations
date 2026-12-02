# Rollbar

Generated from [`src/catalogue/rollbar.ts`](../../src/catalogue/rollbar.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.rollbar.com/reference/getting-started-1>
- Id: `rollbar`, imported from `0-integrations/catalogue/rollbar`
- Categories: monitoring
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.rollbar.com/api/1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call in the `x-rollbar-access-token` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Project access token | the person, secret |  |  | A project access token with the read and write scopes, made in the project settings, under Project Access Tokens. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.items.list(…)`

`GET /items` · [docs](<https://docs.rollbar.com/reference/list-all-items>)

Yields each record: an object with `id` (an integer), `project_id?` (an integer), `title?` (a string), `status?` (a string), `first_occurrence_timestamp?` (an integer).

Paged (`page`), read with `for await`.

### `api.items.get(…)`

`GET /item/{itemid}` · [docs](<https://docs.rollbar.com/reference/get-an-item-by-id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `itemid` | path | an integer | yes |  |

Returns an object with `result` (an object with `id` (an integer), `project_id?` (an integer), `title?` (a string), `status?` (a string), `first_occurrence_timestamp?` (an integer)), or `null` when it is not found.

### `api.items.update(…)`

`PATCH /item/{itemid}` · [docs](<https://docs.rollbar.com/reference/update-an-item>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `itemid` | path | an integer | yes |  |
| `status` | body | a string, one of `active`, `resolved`, `muted` | no |  |
| `title` | body | a string | no |  |

Returns an object with `result` (an object with `status?` (a string), `title?` (a string)).
