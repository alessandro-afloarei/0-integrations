# Linear

Generated from [`src/catalogue/linear.ts`](../../src/catalogue/linear.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://linear.app/developers/graphql#authentication>
- Import: `import { linear } from '0-integrations/catalogue/linear'`
- Categories: tasks
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.linear.app/graphql`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.linear` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://linear.app/oauth/authorize`; the code is exchanged at `https://api.linear.app/oauth/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/linear`.
- Scopes: `read`, `issues:create`.
- Refresh: `https://api.linear.app/oauth/token`.
- Revoke: RFC 7009 at `https://api.linear.app/oauth/revoke`, sending refresh token, else access token.

### Key

Use `signInWith(linear, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call in the `authorization` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | Personal API key | the user, secret | Create it in your account settings, under Security \& Access, with Write access to the teams the app works on: a key can be limited to some permissions and teams, and admins can stop members creating keys. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.issues.list(…)`

GraphQL (`POST` to base) · [docs](<https://linear.app/developers/pagination>)

```graphql
query Issues($teamId: ID!, $first: Int, $after: String) { issues(filter: { team: { id: { eq: $teamId } } }, first: $first, after: $after) { nodes { id title url state { id name } team { id } createdAt updatedAt } pageInfo { hasNextPage endCursor } } }
```

| Parameter | In | Type | Required |
|---|---|---|---|
| `teamId` | variables | `string` | yes |
| `first` | variables | `integer` | no |

Yields `{ id: string; title: string; url: string; state: { id: string; name: string }; team: { id: string }; createdAt: string; updatedAt: string }`.

Paged (`cursor`), read with `for await`.

### `api.issues.get(…)`

GraphQL (`POST` to base) · [docs](<https://linear.app/developers/graphql#queries-and-mutations>)

```graphql
query Issue($id: String!) { issue(id: $id) { id title url state { id name } team { id } createdAt updatedAt } }
```

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | variables | `string` | yes |

Returns `{ data: { issue: { id: string; title: string; url: string; state: { id: string; name: string }; team: { id: string }; createdAt: string; updatedAt: string } } }`.

### `api.issues.create(…)`

GraphQL (`POST` to base) · [docs](<https://linear.app/developers/graphql#creating-and-editing-issues>)

```graphql
mutation IssueCreate($input: IssueCreateInput!) { issueCreate(input: $input) { success issue { id title url state { id name } team { id } createdAt updatedAt } } }
```

| Parameter | In | Type | Required |
|---|---|---|---|
| `input` | variables | `{ teamId: string; title?: string; description?: string; stateId?: string }` | yes |

Returns `{ data: { issueCreate: { issue?: { id: string; title: string; url: string; state: { id: string; name: string }; team: { id: string }; createdAt: string; updatedAt: string }; success: boolean } } }`.

### `api.issues.update(…)`

GraphQL (`POST` to base) · [docs](<https://linear.app/developers/graphql#creating-and-editing-issues>)

```graphql
mutation IssueUpdate($id: String!, $input: IssueUpdateInput!) { issueUpdate(id: $id, input: $input) { success issue { id title url state { id name } team { id } createdAt updatedAt } } }
```

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | variables | `string` | yes |
| `input` | variables | `{ title?: string; description?: string; stateId?: string; teamId?: string }` | yes |

Returns `{ data: { issueUpdate: { issue?: { id: string; title: string; url: string; state: { id: string; name: string }; team: { id: string }; createdAt: string; updatedAt: string }; success: boolean } } }`.

### `api.teams.list(…)`

GraphQL (`POST` to base) · [docs](<https://linear.app/developers/graphql#queries-and-mutations>)

```graphql
query Teams($first: Int, $after: String) { teams(first: $first, after: $after) { nodes { id name createdAt updatedAt } pageInfo { hasNextPage endCursor } } }
```

| Parameter | In | Type | Required |
|---|---|---|---|
| `first` | variables | `integer` | no |

Yields `{ id: string; name: string; createdAt: string; updatedAt: string }`.

Paged (`cursor`), read with `for await`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `linear-signature`.
Timestamp in body `webhookTimestamp` (checked for age).

Webhook endpoint: `<baseUrl>/webhooks/linear`.
