# `problems`

`problemList` (`0-integrations/problems`) answers "what is broken right now?" for every customer's connections: one problem for each cause and connection, with who has to act and since when. A problem closes by itself once it is over.

```ts
import { problemList } from '0-integrations/problems';

const problems = problemList({ query, onError: error => { report(error); } }); // your Query and your error reporting

const app = integrations({ /* ... */ onEvent: problems.onEvent, onCall: problems.onCall });
const worker = syncWorker({ app, store, query, sources, onEvent: problems.onEvent });

await problems.listAll(); // for your own team
// [{ connectionId, tenantId, ownerId, provider: 'hubspot', cause: 'access_denied', actor: 'customer', streams: ['deals'], operations: ['deals.create'],
//    detail: 'MISSING_SCOPES', since: '2027-01-02T08:10:00.000Z', lastSeenAt: '2027-01-02T08:40:00.000Z', closedAt: null }]
```

[`operations`](operations.md) has a screen for the list. Apply [`postgres-009.sql`](postgres.md#migrations) first. It adds `integrations.problems`. To give one event to two functions, call both: `onEvent: event => { void events.add(event); void problems.onEvent(event); }`.

## The causes

| `cause` | What it means | `actor` | What helps |
|---|---|---|---|
| `reconnect_needed` | The provider no longer accepts the sign-in. | `customer` | They connect again. |
| `access_denied` | The provider answered `403`: the account they connected may not read or write this. | `customer` | They give the account the access, or connect one that has it. `detail` often says what is missing. |
| `provider_unavailable` | The provider does not answer, or answers with a `5xx`. | `provider` | Nothing but waiting. The library tries again by itself. |
| `rate_limited` | The provider keeps saying that it is asked too often. | `provider` | Ask less often: a longer `every`, fewer calls. |
| `provider_error` | A synced stream keeps being refused, or its answers cannot be read. | `app` | Read the error the worker gave to `onError`. |
| `deletions_held` | A large deletion waits for [`confirmDeletions`](sync.md#deletions). | `app` | Ask the customer whether it is meant. |
| `destination_failed` | Your `onChanges` throws. | `app` | Repair what it writes to. |
| `stream_unknown`, `id_missing`, `internal_error` | As the [sync guide](sync.md#when-something-goes-wrong) has them. | `app` | See there. |

## When one opens and when it is over

- **Connections and synced streams** are read from the library's own tables each time you ask for the list, so an event lost in a crash never leaves a problem that is over, or hides one that is not. `onEvent` only makes it known sooner.
- **Calls of your app** come in through `onCall`. A `403` is a problem at once. An outage or a rate limit is one from the fifth call in a row that meets it. The sync worker's calls count for a rate limit, which its streams only wait out.
- **A call that works** ends an outage and a rate limit for its connection, and `access_denied` for that operation. When another process found the problem, that can take half a minute, and the next call that works after it.
- **Signing in again** ends the `access_denied` of calls: the next one shows whether the access is there. A removed connection takes its problems with it.
- **A call you no longer make** ends nothing. Take its problem off the list with [`close`](#functions). One that is still there opens again.

## Functions

- **`list(owner, { connectionId?, closedAfter? })`** gives the open problems of one owner's connections, the oldest first. With `closedAfter`, a `Date`, it gives those too that were over since then. It writes what it finds, so use the same database role as for the rest.
- **`listAll({ tenantId?, connectionId?, closedAfter? })`** gives those of every customer, or of everyone in one. It is for your own team: check who is asking before you answer with it. An empty or missing `tenantId` that is passed throws `tenant_invalid`.
- **`close(connectionId, owner, cause)`** takes one off the list, and answers `false` when this owner has no such problem. A problem has its `tenantId` and `ownerId`, so it can be given as the owner: `close(problem.connectionId, problem, problem.cause)`.
- **`onEvent`**, an option, is told once when a problem opens and once when it is over, as `{ type: 'problem.opened' | 'problem.closed', connectionId, tenantId, ownerId, provider, cause, actor, streams, operations }`. Give it [`eventOutbox`](events.md)'s `add` to have them sent to a service of yours. When one process opens a problem and another ends it at the same moment, the two events can come in either order. A problem nobody reports by event is told of by the next list that is asked for, so call `listAll` from a job every few minutes if you depend on being told.
- **`onError`** gets a database error that kept a problem from being written. `list`, `listAll` and `close` throw theirs.

To show a customer what is theirs to do:

```ts
const mine = (await problems.list({ tenantId, ownerId })).filter(({ actor }) => actor === 'customer');
```

## Limits to know

- **It needs Postgres**, as the sync worker does. With connections in [a store of your own](handler.md#your-own-store), pass `connectionsElsewhere: true`, or every problem counts as that of a removed connection and the list stays empty. A sign-in that has ended then shows once a synced stream waits for it, and a removed connection's problems go with its `connection.disconnected` event, or where a stream is in one, once the worker has erased the stream at its next turn.
- **Only a `403` counts as missing access.** Some providers say so with another status, and the call then fails with no problem opened.
- **A refused argument is no problem** of the connection, and neither are webhooks that fail: those go to your own error reporting.
- **Each failed call that counts costs a query,** and so does the first that works after it. Once the problem is open, it is written at most once a minute. Other calls cost no query, apart from one every half minute in each process.
- **Problems that are over stay** in the table with `closed_at`. Delete them when you like: `delete from integrations.problems where closed_at < now() - interval '90 days'`.
