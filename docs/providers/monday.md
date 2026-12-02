# monday.com

Generated from [`src/catalogue/monday.ts`](../../src/catalogue/monday.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `monday`, imported from `0-integrations/catalogue/monday`
- Categories: tasks
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.monday.com/api-reference/docs/authentication
- Base URL: `https://api.monday.com/v2`

## Sign-in

### OAuth 2

The person consents at `https://auth.monday.com/oauth2/authorize`; the code is exchanged at `https://auth.monday.com/oauth_ms/oauth/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | Personal API token | the person, secret |  |  | For your own account or your team's own app: an app for other people connects with the OAuth 2 sign-in. Open your profile picture, then Developers, then API token. It can do what you can in monday.com; guests have none and viewers cannot use the API. |

- Scopes asked: `me:read`, `boards:read`, `boards:write`.
- Refresh: a grant with a refresh token is refreshed at `https://auth.monday.com/oauth_ms/oauth/token`.
- Revoke: RFC 7009 at `https://auth.monday.com/oauth_ms/oauth/revoke`, the refresh and access token.

```ts
import { monday } from '0-integrations/catalogue/monday';

// In integrations({ ... }):
entries: [monday],
oauth: { monday: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/monday; the person starts with a form posted to https://app.example.com/api/integrations/connect/monday.
const api = await app.open(monday, connectionId, owner);
const answer = await api?.items.list({ boardId: …, limit: … });
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | Personal API token | the person, secret |  |  | For your own account or your team's own app: an app for other people connects with the OAuth 2 sign-in. Open your profile picture, then Developers, then API token. It can do what you can in monday.com; guests have none and viewers cannot use the API. |

```ts
import { monday } from '0-integrations/catalogue/monday';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(monday, 'key')],

// The person's form posts { secret: { apiToken } } to https://app.example.com/api/integrations/connect/monday.
const api = await app.open(monday, connectionId, owner);
const answer = await api?.items.list({ boardId: …, limit: … });
```

## Operations

A key ending in `?` may be missing or null.

### `items.list`

GraphQL, `POST` to the base · [docs](https://developer.monday.com/api-reference/reference/items-page)

```graphql
query Items($boardId: ID!, $limit: Int!, $cursor: String) { boards(ids: [$boardId]) { items_page(limit: $limit, cursor: $cursor) { cursor items { id name state board { id } url created_at updated_at } } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `boardId` | variables | a string | yes |  |
| `limit` | variables | an integer | yes |  |

Returns an object with `data` (an object with `boards` (a list, each an object with `items_page` (an object with `cursor?` (a string), `items` (a list, each an object with `id` (a string), `name` (a string), `state?` (a string), `board?` (an object with `id` (a string)), `url` (a string), `created_at?` (any JSON value), `updated_at?` (any JSON value))))).

Paged (`cursor`): a walk reads the records at `data.boards.0.items_page.items`.

### `items.get`

GraphQL, `POST` to the base · [docs](https://developer.monday.com/api-reference/reference/items)

```graphql
query Item($id: ID!) { items(ids: [$id]) { id name state board { id } url created_at updated_at } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | variables | a string | yes |  |

Returns an object with `data` (an object with `items` (a list, each an object with `id` (a string), `name` (a string), `state?` (a string), `board?` (an object with `id` (a string)), `url` (a string), `created_at?` (any JSON value), `updated_at?` (any JSON value))).

### `items.create`

GraphQL, `POST` to the base · [docs](https://developer.monday.com/api-reference/reference/items)

```graphql
mutation CreateItem($board_id: ID!, $item_name: String!, $group_id: String, $column_values: JSON) { create_item(board_id: $board_id, item_name: $item_name, group_id: $group_id, column_values: $column_values) { id name state board { id } url created_at updated_at } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `board_id` | variables | a string | yes |  |
| `item_name` | variables | a string | yes |  |
| `group_id` | variables | a string | no |  |
| `column_values` | variables | a string | no |  |

Returns an object with `data` (an object with `create_item?` (an object with `id` (a string), `name` (a string), `state?` (a string), `board?` (an object with `id` (a string)), `url` (a string), `created_at?` (any JSON value), `updated_at?` (any JSON value))).

### `items.update`

GraphQL, `POST` to the base · [docs](https://developer.monday.com/api-reference/reference/columns)

```graphql
mutation ($board_id: ID!, $item_id: ID!, $column_value: JSON!) {change_multiple_column_values (item_id: $item_id, board_id: $board_id, column_values: $column_value) { id name state board { id } url created_at updated_at }}
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `board_id` | variables | a string | yes |  |
| `item_id` | variables | a string | yes |  |
| `column_value` | variables | a string | yes |  |

Returns an object with `data` (an object with `change_multiple_column_values?` (an object with `id` (a string), `name` (a string), `state?` (a string), `board?` (an object with `id` (a string)), `url` (a string), `created_at?` (any JSON value), `updated_at?` (any JSON value))).

### `boards.list`

GraphQL, `POST` to the base · [docs](https://developer.monday.com/api-reference/reference/boards)

```graphql
query Boards($limit: Int, $page: Int) { boards(limit: $limit, page: $page) { id name state workspace_id url updated_at } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | variables | an integer | no |  |

Returns an object with `data` (an object with `boards` (a list, each an object with `id` (a string), `name` (a string), `state` (a string), `workspace_id?` (a string), `url` (a string), `updated_at?` (any JSON value))).

Paged (`page`): a walk reads the records at `data.boards`.
