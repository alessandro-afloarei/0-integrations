# Linear

Generated from [`src/catalogue/linear.ts`](../../src/catalogue/linear.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `linear`, imported from `0-integrations/catalogue/linear`
- Categories: tasks
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://linear.app/developers/graphql#authentication
- Base URL: `https://api.linear.app/graphql`

## Sign-in

### OAuth 2

The person consents at `https://linear.app/oauth/authorize`; the code is exchanged at `https://api.linear.app/oauth/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | Personal API key | the person, secret |  |  | Create it in your account settings, under Security & Access, with Write access to the teams the app works on: a key can be limited to some permissions and teams, and admins can stop members creating keys. |

- Scopes asked: `read`, `issues:create`.
- Refresh: a grant with a refresh token is refreshed at `https://api.linear.app/oauth/token`.
- Revoke: RFC 7009 at `https://api.linear.app/oauth/revoke`, the refresh and access token.

```ts
import { linear } from '0-integrations/catalogue/linear';

// In integrations({ ... }):
entries: [linear],
oauth: { linear: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/linear; the person starts with a form posted to https://app.example.com/api/integrations/connect/linear.
const api = await app.open(linear, connectionId, owner);
const answer = await api?.issues.list({ teamId: … });
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | Personal API key | the person, secret |  |  | Create it in your account settings, under Security & Access, with Write access to the teams the app works on: a key can be limited to some permissions and teams, and admins can stop members creating keys. |

```ts
import { linear } from '0-integrations/catalogue/linear';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(linear, 'key')],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/linear.
const api = await app.open(linear, connectionId, owner);
const answer = await api?.issues.list({ teamId: … });
```

## Operations

A key ending in `?` may be missing or null.

### `issues.list`

GraphQL, `POST` to the base · [docs](https://linear.app/developers/pagination)

```graphql
query Issues($teamId: ID!, $first: Int, $after: String) { issues(filter: { team: { id: { eq: $teamId } } }, first: $first, after: $after) { nodes { id title url state { id name } team { id } createdAt updatedAt } pageInfo { hasNextPage endCursor } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `teamId` | variables | a string | yes |  |
| `first` | variables | an integer | no |  |

Returns an object with `data` (an object with `issues` (an object with `nodes` (a list, each an object with `id` (a string), `title` (a string), `url` (a string), `state` (an object with `id` (a string), `name` (a string)), `team` (an object with `id` (a string)), `createdAt` (a string), `updatedAt` (a string)), `pageInfo` (an object with `hasNextPage` (a boolean), `endCursor?` (a string)))).

Paged (`cursor`): a walk reads the records at `data.issues.nodes`.

### `issues.get`

GraphQL, `POST` to the base · [docs](https://linear.app/developers/graphql#queries-and-mutations)

```graphql
query Issue($id: String!) { issue(id: $id) { id title url state { id name } team { id } createdAt updatedAt } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | variables | a string | yes |  |

Returns an object with `data` (an object with `issue` (an object with `id` (a string), `title` (a string), `url` (a string), `state` (an object with `id` (a string), `name` (a string)), `team` (an object with `id` (a string)), `createdAt` (a string), `updatedAt` (a string))).

### `issues.create`

GraphQL, `POST` to the base · [docs](https://linear.app/developers/graphql#creating-and-editing-issues)

```graphql
mutation IssueCreate($input: IssueCreateInput!) { issueCreate(input: $input) { success issue { id title url state { id name } team { id } createdAt updatedAt } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `input` | variables | an object with `teamId` (a string), `title?` (a string), `description?` (a string), `stateId?` (a string) | yes |  |

Returns an object with `data` (an object with `issueCreate` (an object with `issue?` (an object with `id` (a string), `title` (a string), `url` (a string), `state` (an object with `id` (a string), `name` (a string)), `team` (an object with `id` (a string)), `createdAt` (a string), `updatedAt` (a string)), `success` (a boolean))).

### `issues.update`

GraphQL, `POST` to the base · [docs](https://linear.app/developers/graphql#creating-and-editing-issues)

```graphql
mutation IssueUpdate($id: String!, $input: IssueUpdateInput!) { issueUpdate(id: $id, input: $input) { success issue { id title url state { id name } team { id } createdAt updatedAt } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | variables | a string | yes |  |
| `input` | variables | an object with `title?` (a string), `description?` (a string), `stateId?` (a string), `teamId?` (a string) | yes |  |

Returns an object with `data` (an object with `issueUpdate` (an object with `issue?` (an object with `id` (a string), `title` (a string), `url` (a string), `state` (an object with `id` (a string), `name` (a string)), `team` (an object with `id` (a string)), `createdAt` (a string), `updatedAt` (a string)), `success` (a boolean))).

### `teams.list`

GraphQL, `POST` to the base · [docs](https://linear.app/developers/graphql#queries-and-mutations)

```graphql
query Teams($first: Int, $after: String) { teams(first: $first, after: $after) { nodes { id name createdAt updatedAt } pageInfo { hasNextPage endCursor } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `first` | variables | an integer | no |  |

Returns an object with `data` (an object with `teams` (an object with `nodes` (a list, each an object with `id` (a string), `name` (a string), `createdAt` (a string), `updatedAt` (a string)), `pageInfo` (an object with `hasNextPage` (a boolean), `endCursor?` (a string)))).

Paged (`cursor`): a walk reads the records at `data.teams.nodes`.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `linear-signature` header.
The timestamp, in the body's `webhookTimestamp`, is checked for age.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/linear` once `webhooks: { secrets: { linear: secret } }` holds the secret.
