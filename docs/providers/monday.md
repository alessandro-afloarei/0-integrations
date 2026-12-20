# monday.com

Generated from [`src/catalogue/monday.ts`](../../src/catalogue/monday.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.monday.com/api-reference/docs/authentication>
- Import: `import { monday } from '0-integrations/catalogue/monday'`
- Categories: tasks
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.monday.com/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.monday` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://auth.monday.com/oauth2/authorize`; the code is exchanged at `https://auth.monday.com/oauth_ms/oauth/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/monday`.
- Scopes: `me:read`, `boards:read`, `boards:write`.
- Refresh: `https://auth.monday.com/oauth_ms/oauth/token`.
- Revoke: RFC 7009 at `https://auth.monday.com/oauth_ms/oauth/revoke`, sending refresh token, else access token.

### Key

Use `signInWith(monday, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call in the `authorization` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiToken` | Personal API token | the user, secret | For your own account or your team's own app: an app for other people connects with the OAuth 2 sign-in. Open your profile picture, then Developers, then API token. It can do what you can in monday.com; guests have none and viewers cannot use the API. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.items.list(…)`

GraphQL (`POST` to base) · [docs](<https://developer.monday.com/api-reference/reference/items-page>)

```graphql
query Items($boardId: ID!, $limit: Int!, $cursor: String) { boards(ids: [$boardId]) { items_page(limit: $limit, cursor: $cursor) { cursor items { id name state board { id } url created_at updated_at } } } }
```

| Parameter | In | Type | Required |
|---|---|---|---|
| `boardId` | variables | `string` | yes |
| `limit` | variables | `integer` | yes |

Yields `{ id: string; name: string; state?: string; board?: { id: string }; url: string; created_at?: unknown; updated_at?: unknown }`.

Paged (`cursor`), read with `for await`.

### `api.items.get(…)`

GraphQL (`POST` to base) · [docs](<https://developer.monday.com/api-reference/reference/items>)

```graphql
query Item($id: ID!) { items(ids: [$id]) { id name state board { id } url created_at updated_at } }
```

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | variables | `string` | yes |

Returns `{ data: { items: { id: string; name: string; state?: string; board?: { id: string }; url: string; created_at?: unknown; updated_at?: unknown }[] } }`.

### `api.items.create(…)`

GraphQL (`POST` to base) · [docs](<https://developer.monday.com/api-reference/reference/items>)

```graphql
mutation CreateItem($board_id: ID!, $item_name: String!, $group_id: String, $column_values: JSON) { create_item(board_id: $board_id, item_name: $item_name, group_id: $group_id, column_values: $column_values) { id name state board { id } url created_at updated_at } }
```

| Parameter | In | Type | Required |
|---|---|---|---|
| `board_id` | variables | `string` | yes |
| `item_name` | variables | `string` | yes |
| `group_id` | variables | `string` | no |
| `column_values` | variables | `string` | no |

Returns `{ data: { create_item?: { id: string; name: string; state?: string; board?: { id: string }; url: string; created_at?: unknown; updated_at?: unknown } } }`.

### `api.items.update(…)`

GraphQL (`POST` to base) · [docs](<https://developer.monday.com/api-reference/reference/columns>)

```graphql
mutation ($board_id: ID!, $item_id: ID!, $column_value: JSON!) {change_multiple_column_values (item_id: $item_id, board_id: $board_id, column_values: $column_value) { id name state board { id } url created_at updated_at }}
```

| Parameter | In | Type | Required |
|---|---|---|---|
| `board_id` | variables | `string` | yes |
| `item_id` | variables | `string` | yes |
| `column_value` | variables | `string` | yes |

Returns `{ data: { change_multiple_column_values?: { id: string; name: string; state?: string; board?: { id: string }; url: string; created_at?: unknown; updated_at?: unknown } } }`.

### `api.boards.list(…)`

GraphQL (`POST` to base) · [docs](<https://developer.monday.com/api-reference/reference/boards>)

```graphql
query Boards($limit: Int, $page: Int) { boards(limit: $limit, page: $page) { id name state workspace_id url updated_at } }
```

| Parameter | In | Type | Required |
|---|---|---|---|
| `limit` | variables | `integer` | no |

Yields `{ id: string; name: string; state: string; workspace_id?: string; url: string; updated_at?: unknown }`.

Paged (`page`), read with `for await`.
