# monday.com

Generated from [`src/catalogue/monday.ts`](../../src/catalogue/monday.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.monday.com/api-reference/docs/authentication>
- Id: `monday`, imported from `0-integrations/catalogue/monday`
- Categories: tasks
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.monday.com/v2`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.monday` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://auth.monday.com/oauth2/authorize`; the code is exchanged at `https://auth.monday.com/oauth_ms/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/monday`.
- Scopes asked: `me:read`, `boards:read`, `boards:write`.
- Refresh: a grant with a refresh token is refreshed at `https://auth.monday.com/oauth_ms/oauth/token`.
- Revoke: RFC 7009 at `https://auth.monday.com/oauth_ms/oauth/revoke`, sending the refresh token, else the access token.

### Key

Offered in place of the first sign-in by `signInWith(monday, 'key')` in `entries`.

The person enters a key, sent on every call in the `authorization` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | Personal API token | the person, secret |  |  | For your own account or your team's own app: an app for other people connects with the OAuth 2 sign-in. Open your profile picture, then Developers, then API token. It can do what you can in monday.com; guests have none and viewers cannot use the API. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.items.list(…)`

GraphQL, `POST` to the base · [docs](<https://developer.monday.com/api-reference/reference/items-page>)

```graphql
query Items($boardId: ID!, $limit: Int!, $cursor: String) { boards(ids: [$boardId]) { items_page(limit: $limit, cursor: $cursor) { cursor items { id name state board { id } url created_at updated_at } } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `boardId` | variables | a string | yes |  |
| `limit` | variables | an integer | yes |  |

Yields each record: an object with `id` (a string), `name` (a string), `state?` (a string), `board?` (an object with `id` (a string)), `url` (a string), `created_at?` (any JSON value), `updated_at?` (any JSON value).

Paged (`cursor`), read with `for await`.

### `api.items.get(…)`

GraphQL, `POST` to the base · [docs](<https://developer.monday.com/api-reference/reference/items>)

```graphql
query Item($id: ID!) { items(ids: [$id]) { id name state board { id } url created_at updated_at } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | variables | a string | yes |  |

Returns an object with `data` (an object with `items` (a list, each an object with `id` (a string), `name` (a string), `state?` (a string), `board?` (an object with `id` (a string)), `url` (a string), `created_at?` (any JSON value), `updated_at?` (any JSON value))).

### `api.items.create(…)`

GraphQL, `POST` to the base · [docs](<https://developer.monday.com/api-reference/reference/items>)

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

### `api.items.update(…)`

GraphQL, `POST` to the base · [docs](<https://developer.monday.com/api-reference/reference/columns>)

```graphql
mutation ($board_id: ID!, $item_id: ID!, $column_value: JSON!) {change_multiple_column_values (item_id: $item_id, board_id: $board_id, column_values: $column_value) { id name state board { id } url created_at updated_at }}
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `board_id` | variables | a string | yes |  |
| `item_id` | variables | a string | yes |  |
| `column_value` | variables | a string | yes |  |

Returns an object with `data` (an object with `change_multiple_column_values?` (an object with `id` (a string), `name` (a string), `state?` (a string), `board?` (an object with `id` (a string)), `url` (a string), `created_at?` (any JSON value), `updated_at?` (any JSON value))).

### `api.boards.list(…)`

GraphQL, `POST` to the base · [docs](<https://developer.monday.com/api-reference/reference/boards>)

```graphql
query Boards($limit: Int, $page: Int) { boards(limit: $limit, page: $page) { id name state workspace_id url updated_at } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | variables | an integer | no |  |

Yields each record: an object with `id` (a string), `name` (a string), `state` (a string), `workspace_id?` (a string), `url` (a string), `updated_at?` (any JSON value).

Paged (`page`), read with `for await`.
