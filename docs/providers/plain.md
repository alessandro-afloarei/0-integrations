# Plain

Generated from [`src/catalogue/plain.ts`](../../src/catalogue/plain.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `plain`, imported from `0-integrations/catalogue/plain`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://www.plain.com/docs/graphql/authentication
- Base URL: `https://core-api.uk.plain.com/graphql/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | A machine user's API key (Settings > Machine users & agents > Add API key), with the permissions thread:read, timeline:read and customer:read. |

```ts
import { plain } from '0-integrations/catalogue/plain';

// In integrations({ ... }):
entries: [plain],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/plain.
const api = await app.open(plain, connectionId, owner);
const answer = await api?.threads.list({ first: … });
```

## Operations

A key ending in `?` may be missing or null.

### `threads.list`

GraphQL, `POST` to the base · [docs](https://www.plain.com/docs/graphql-reference/queries/threads)

```graphql
query Threads($filters: ThreadsFilter, $first: Int, $after: String) { threads(filters: $filters, first: $first, after: $after) { edges { node { id ref title status priority customer { id } createdAt { iso8601 } updatedAt { iso8601 } } } pageInfo { hasNextPage endCursor } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filters` | variables | any JSON value | no | A ThreadsFilter (statuses, customer IDs, labels, …). |
| `first` | variables | an integer | yes | 25 by default, at most 100. |

Returns an object with `data` (an object with `threads` (an object with `edges` (a list, each an object with `node` (an object with `id` (a string), `ref` (a string), `title` (a string), `status` (a string), `priority` (an integer), `customer` (an object with `id` (a string)), `createdAt` (an object with `iso8601` (a string)), `updatedAt` (an object with `iso8601` (a string)))), `pageInfo` (an object with `hasNextPage` (a boolean), `endCursor?` (a string)))).

Paged (`cursor`): a walk reads the records at `data.threads.edges`.

### `threads.search`

GraphQL, `POST` to the base · [docs](https://www.plain.com/docs/graphql-reference/queries/searchThreads)

```graphql
query SearchThreads($searchQuery: ThreadsSearchQuery!, $first: Int, $after: String) { searchThreads(searchQuery: $searchQuery, first: $first, after: $after) { edges { node { thread { id ref title status priority customer { id } createdAt { iso8601 } updatedAt { iso8601 } } } } pageInfo { hasNextPage endCursor } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `searchQuery` | variables | an object with `term` (a string) | yes | `term`, 3 to 500 characters, matched against titles, messages and customers' names and emails. |
| `first` | variables | an integer | yes | 25 by default, at most 100. |

Returns an object with `data` (an object with `searchThreads` (an object with `edges` (a list, each an object with `node` (an object with `thread` (an object with `id` (a string), `ref` (a string), `title` (a string), `status` (a string), `priority` (an integer), `customer` (an object with `id` (a string)), `createdAt` (an object with `iso8601` (a string)), `updatedAt` (an object with `iso8601` (a string))))), `pageInfo` (an object with `hasNextPage` (a boolean), `endCursor?` (a string)))).

Paged (`cursor`): a walk reads the records at `data.searchThreads.edges`.

### `threads.get`

GraphQL, `POST` to the base · [docs](https://www.plain.com/docs/graphql-reference/queries/thread)

```graphql
query Thread($threadId: ID!) { thread(threadId: $threadId) { id ref title status priority customer { id } createdAt { iso8601 } updatedAt { iso8601 } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `threadId` | variables | a string | yes |  |

Returns an object with `data` (an object with `thread?` (an object with `id` (a string), `ref` (a string), `title` (a string), `status` (a string), `priority` (an integer), `customer` (an object with `id` (a string)), `createdAt` (an object with `iso8601` (a string)), `updatedAt` (an object with `iso8601` (a string)))).

### `timelineEntries.list`

GraphQL, `POST` to the base · [docs](https://www.plain.com/docs/graphql-reference/queries/thread)

```graphql
query ThreadTimeline($threadId: ID!, $filters: ThreadTimelineEntriesFilter, $first: Int, $after: String) { thread(threadId: $threadId) { timelineEntries(filters: $filters, first: $first, after: $after) { edges { node { id timestamp { iso8601 } entry { __typename ... on ChatEntry { chatText: text } ... on EmailEntry { textContent } ... on NoteEntry { noteText: text } } } } pageInfo { hasNextPage endCursor } } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `threadId` | variables | a string | yes |  |
| `filters` | variables | an object with `isMessage?` (a boolean) | no | `isMessage: true` for messages only. |
| `first` | variables | an integer | yes | 25 by default, at most 100. |

Returns an object with `data` (an object with `thread?` (an object with `timelineEntries` (an object with `edges` (a list, each an object with `node` (an object with `id` (a string), `timestamp` (an object with `iso8601` (a string)), `entry` (any JSON value))), `pageInfo` (an object with `hasNextPage` (a boolean), `endCursor?` (a string))))).

Paged (`cursor`): a walk reads the records at `data.thread.timelineEntries.edges`.

### `customers.list`

GraphQL, `POST` to the base · [docs](https://www.plain.com/docs/graphql-reference/queries/customers)

```graphql
query Customers($first: Int, $after: String) { customers(first: $first, after: $after) { edges { node { id externalId fullName shortName email { email } createdAt { iso8601 } updatedAt { iso8601 } } } pageInfo { hasNextPage endCursor } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `first` | variables | an integer | yes | 25 by default, at most 100. |

Returns an object with `data` (an object with `customers` (an object with `edges` (a list, each an object with `node` (an object with `id` (a string), `externalId?` (a string), `fullName` (a string), `shortName?` (a string), `email` (an object with `email` (a string)), `createdAt` (an object with `iso8601` (a string)), `updatedAt` (an object with `iso8601` (a string)))), `pageInfo` (an object with `hasNextPage` (a boolean), `endCursor?` (a string)))).

Paged (`cursor`): a walk reads the records at `data.customers.edges`.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `plain-request-signature` header.
The timestamp, in the body's `webhookMetadata.webhookDeliveryAttemptTimestamp`, is checked for age.
Each delivery is deduped on `id`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/plain` once `webhooks: { secrets: { plain: secret } }` holds the secret.
