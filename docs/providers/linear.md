# Linear

Generated from [`src/catalogue/linear.ts`](../../src/catalogue/linear.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://linear.app/developers/graphql#authentication>
- Id: `linear`, imported from `0-integrations/catalogue/linear`
- Categories: tasks
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.linear.app/graphql`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.linear` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://linear.app/oauth/authorize`; the code is exchanged at `https://api.linear.app/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/linear`.
- Scopes asked: `read`, `issues:create`.
- Refresh: a grant with a refresh token is refreshed at `https://api.linear.app/oauth/token`.
- Revoke: RFC 7009 at `https://api.linear.app/oauth/revoke`, sending the refresh token, else the access token.

### Key

Offered in place of the first sign-in by `signInWith(linear, 'key')` in `entries`.

The person enters a key, sent on every call in the `authorization` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | Personal API key | the person, secret |  |  | Create it in your account settings, under Security \& Access, with Write access to the teams the app works on: a key can be limited to some permissions and teams, and admins can stop members creating keys. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.issues.list(…)`

GraphQL, `POST` to the base · [docs](<https://linear.app/developers/pagination>)

```graphql
query Issues($teamId: ID!, $first: Int, $after: String) { issues(filter: { team: { id: { eq: $teamId } } }, first: $first, after: $after) { nodes { id title url state { id name } team { id } createdAt updatedAt } pageInfo { hasNextPage endCursor } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `teamId` | variables | a string | yes |  |
| `first` | variables | an integer | no |  |

Yields each record: an object with `id` (a string), `title` (a string), `url` (a string), `state` (an object with `id` (a string), `name` (a string)), `team` (an object with `id` (a string)), `createdAt` (a string), `updatedAt` (a string).

Paged (`cursor`), read with `for await`.

### `api.issues.get(…)`

GraphQL, `POST` to the base · [docs](<https://linear.app/developers/graphql#queries-and-mutations>)

```graphql
query Issue($id: String!) { issue(id: $id) { id title url state { id name } team { id } createdAt updatedAt } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | variables | a string | yes |  |

Returns an object with `data` (an object with `issue` (an object with `id` (a string), `title` (a string), `url` (a string), `state` (an object with `id` (a string), `name` (a string)), `team` (an object with `id` (a string)), `createdAt` (a string), `updatedAt` (a string))).

### `api.issues.create(…)`

GraphQL, `POST` to the base · [docs](<https://linear.app/developers/graphql#creating-and-editing-issues>)

```graphql
mutation IssueCreate($input: IssueCreateInput!) { issueCreate(input: $input) { success issue { id title url state { id name } team { id } createdAt updatedAt } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `input` | variables | an object with `teamId` (a string), `title?` (a string), `description?` (a string), `stateId?` (a string) | yes |  |

Returns an object with `data` (an object with `issueCreate` (an object with `issue?` (an object with `id` (a string), `title` (a string), `url` (a string), `state` (an object with `id` (a string), `name` (a string)), `team` (an object with `id` (a string)), `createdAt` (a string), `updatedAt` (a string)), `success` (a boolean))).

### `api.issues.update(…)`

GraphQL, `POST` to the base · [docs](<https://linear.app/developers/graphql#creating-and-editing-issues>)

```graphql
mutation IssueUpdate($id: String!, $input: IssueUpdateInput!) { issueUpdate(id: $id, input: $input) { success issue { id title url state { id name } team { id } createdAt updatedAt } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | variables | a string | yes |  |
| `input` | variables | an object with `title?` (a string), `description?` (a string), `stateId?` (a string), `teamId?` (a string) | yes |  |

Returns an object with `data` (an object with `issueUpdate` (an object with `issue?` (an object with `id` (a string), `title` (a string), `url` (a string), `state` (an object with `id` (a string), `name` (a string)), `team` (an object with `id` (a string)), `createdAt` (a string), `updatedAt` (a string)), `success` (a boolean))).

### `api.teams.list(…)`

GraphQL, `POST` to the base · [docs](<https://linear.app/developers/graphql#queries-and-mutations>)

```graphql
query Teams($first: Int, $after: String) { teams(first: $first, after: $after) { nodes { id name createdAt updatedAt } pageInfo { hasNextPage endCursor } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `first` | variables | an integer | no |  |

Yields each record: an object with `id` (a string), `name` (a string), `createdAt` (a string), `updatedAt` (a string).

Paged (`cursor`), read with `for await`.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `linear-signature` header.
The timestamp, in the body's `webhookTimestamp`, is checked for age.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/linear`.
