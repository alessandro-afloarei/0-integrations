# Plain

Generated from [`src/catalogue/plain.ts`](../../src/catalogue/plain.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://www.plain.com/docs/graphql/authentication>
- Import: `import { plain } from '0-integrations/catalogue/plain'`
- Categories: support
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://core-api.uk.plain.com/graphql/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | A machine user's API key (Settings \> Machine users \& agents \> Add API key), with the permissions thread:read, timeline:read and customer:read. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.threads.list(…)`

GraphQL (`POST` to base) · [docs](<https://www.plain.com/docs/graphql-reference/queries/threads>)

```graphql
query Threads($filters: ThreadsFilter, $first: Int, $after: String) { threads(filters: $filters, first: $first, after: $after) { edges { node { id ref title status priority customer { id } createdAt { iso8601 } updatedAt { iso8601 } } } pageInfo { hasNextPage endCursor } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filters` | variables | `unknown` | no | A ThreadsFilter (statuses, customer IDs, labels, …). |
| `first` | variables | `integer` | yes | 25 by default, at most 100. |

Yields `{ node: { id: string; ref: string; title: string; status: string; priority: integer; customer: { id: string }; createdAt: { iso8601: string }; updatedAt: { iso8601: string } } }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `filters`, sent as `{"updatedAt":{"after":"{since}"}}`.

### `api.threads.search(…)`

GraphQL (`POST` to base) · [docs](<https://www.plain.com/docs/graphql-reference/queries/searchThreads>)

```graphql
query SearchThreads($searchQuery: ThreadsSearchQuery!, $first: Int, $after: String) { searchThreads(searchQuery: $searchQuery, first: $first, after: $after) { edges { node { thread { id ref title status priority customer { id } createdAt { iso8601 } updatedAt { iso8601 } } } } pageInfo { hasNextPage endCursor } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `searchQuery` | variables | `{ term: string }` | yes | `term`, 3 to 500 characters, matched against titles, messages and customers' names and emails. |
| `first` | variables | `integer` | yes | 25 by default, at most 100. |

Yields `{ node: { thread: { id: string; ref: string; title: string; status: string; priority: integer; customer: { id: string }; createdAt: { iso8601: string }; updatedAt: { iso8601: string } } } }`.

Paged (`cursor`), read with `for await`.

### `api.threads.get(…)`

GraphQL (`POST` to base) · [docs](<https://www.plain.com/docs/graphql-reference/queries/thread>)

```graphql
query Thread($threadId: ID!) { thread(threadId: $threadId) { id ref title status priority customer { id } createdAt { iso8601 } updatedAt { iso8601 } } }
```

| Parameter | In | Type | Required |
|---|---|---|---|
| `threadId` | variables | `string` | yes |

Returns `{ data: { thread?: { id: string; ref: string; title: string; status: string; priority: integer; customer: { id: string }; createdAt: { iso8601: string }; updatedAt: { iso8601: string } } } }`.

### `api.timelineEntries.list(…)`

GraphQL (`POST` to base) · [docs](<https://www.plain.com/docs/graphql-reference/queries/thread>)

```graphql
query ThreadTimeline($threadId: ID!, $filters: ThreadTimelineEntriesFilter, $first: Int, $after: String) { thread(threadId: $threadId) { timelineEntries(filters: $filters, first: $first, after: $after) { edges { node { id timestamp { iso8601 } entry { __typename ... on ChatEntry { chatText: text } ... on EmailEntry { textContent } ... on NoteEntry { noteText: text } } } } pageInfo { hasNextPage endCursor } } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `threadId` | variables | `string` | yes |  |
| `filters` | variables | `{ isMessage?: boolean }` | no | `isMessage: true` for messages only. |
| `first` | variables | `integer` | yes | 25 by default, at most 100. |

Yields `{ node: { id: string; timestamp: { iso8601: string }; entry: unknown } }`.

Paged (`cursor`), read with `for await`.

### `api.customers.list(…)`

GraphQL (`POST` to base) · [docs](<https://www.plain.com/docs/graphql-reference/queries/customers>)

```graphql
query Customers($filters: CustomersFilter, $first: Int, $after: String) { customers(filters: $filters, first: $first, after: $after) { edges { node { id externalId fullName shortName email { email } createdAt { iso8601 } updatedAt { iso8601 } } } pageInfo { hasNextPage endCursor } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filters` | variables | `unknown` | no | A CustomersFilter (company, tenant, when it last changed, …). |
| `first` | variables | `integer` | yes | 25 by default, at most 100. |

Yields `{ node: { id: string; externalId?: string; fullName: string; shortName?: string; email: { email: string }; createdAt: { iso8601: string }; updatedAt: { iso8601: string } } }`.

Paged (`cursor`), read with `for await`. [Reads only what changed](../modules/client.md#a-list-that-reads-only-what-changed) via `filters`, sent as `{"updatedAt":{"after":"{since}"}}`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `plain-request-signature`.
Timestamp in body `webhookMetadata.webhookDeliveryAttemptTimestamp` (checked for age).
Deduped on body `id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/plain`.
