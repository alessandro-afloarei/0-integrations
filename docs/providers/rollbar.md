# Rollbar

Generated from [`src/catalogue/rollbar.ts`](../../src/catalogue/rollbar.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `rollbar`, imported from `0-integrations/catalogue/rollbar`
- Categories: monitoring
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.rollbar.com/reference/getting-started-1
- Base URL: `https://api.rollbar.com/api/1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Project access token | the person, secret |  |  | A project access token with the read and write scopes, made in the project settings, under Project Access Tokens. |

```ts
import { rollbar } from '0-integrations/catalogue/rollbar';

// In integrations({ ... }):
entries: [rollbar],

// The person's form posts { secret: { accessToken } } to https://app.example.com/api/integrations/connect/rollbar.
const api = await app.open(rollbar, connectionId, owner);
const answer = await api?.items.list();
```

## Operations

A key ending in `?` may be missing or null.

### `items.list`

`GET /items` · [docs](https://docs.rollbar.com/reference/list-all-items)

Returns an object with `result` (an object with `items` (a list, each an object with `id` (an integer), `project_id?` (an integer), `title?` (a string), `status?` (a string), `first_occurrence_timestamp?` (an integer))).

Paged (`page`): a walk reads the records at `result.items`.

### `items.get`

`GET /item/{itemid}` · [docs](https://docs.rollbar.com/reference/get-an-item-by-id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `itemid` | path | an integer | yes |  |

Returns an object with `result` (an object with `id` (an integer), `project_id?` (an integer), `title?` (a string), `status?` (a string), `first_occurrence_timestamp?` (an integer)), or null when it is not found.

### `items.update`

`PATCH /item/{itemid}` · [docs](https://docs.rollbar.com/reference/update-an-item)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `itemid` | path | an integer | yes |  |
| `status` | body | a string, one of `active`, `resolved`, `muted` | no |  |
| `title` | body | a string | no |  |

Returns an object with `result` (an object with `status?` (a string), `title?` (a string)).
