# `operations`

Screens for whoever looks after the connections, in your own admin pages: what is broken and who has to act, every customer's connections with their synced streams, and who did what. `<Operations>` (`0-integrations/react-operations`) draws them, and `operationsHandler` (`0-integrations/operations`) answers what they ask.

## Mount them

The handler is a `Request` to `Response` function for `GET` and `POST` under its `baseUrl`, as the [connect handler](handler.md) is:

```ts
import { operationsHandler } from '0-integrations/operations';

const operations = operationsHandler({
  baseUrl: 'https://app.example.com/api/operations',
  query,                  // your Query, as for the rest
  problems, worker, audit, // your problemList, syncWorker and auditTrail
  entries,                // for the names of the providers
  operator: async request => {
    const user = await sessionOf(request);
    return user?.role === 'support' ? { name: `user:${user.id}` } : null;
  },
});
```

The page, in React `^18.2.0 || ^19.0.0`:

```tsx
import { Operations } from '0-integrations/react-operations';

export default function Support() {
  return <Operations base="/api/operations" />;
}
```

**`operator` decides who sees this.** It is asked at every request. Answer `null` for anyone who is not of your team: what it lets in sees every customer's connections. With a `tenantId`, as `{ name, tenantId }`, a person sees and changes only that customer's, which makes it a page for a customer's own administrator. `name` is who the log says did it.

Leave out `worker` if you sync nothing. All of it needs Postgres, with the tables of [`problems`](problems.md) and [`audit`](audit.md).

## What an operator can do

- **See what is broken,** the oldest first, with the cause, who has to act and since when.
- **Find a connection** by customer, person, service, account name or connection id, and look at one: its sign-in, its streams with how fresh they are, its problems and its log.
- **Read a connection's streams now,** instead of at their next turn.
- **Let a held deletion through.** It takes a second yes that names the number of records. If that number has changed since it was shown, nothing is deleted and the operator is asked to look again.
- **Take a problem off the list** that no call will end by itself.

Each of these acts is in the [audit trail](audit.md), as `sync.asked`, `sync.deletions_confirmed` and `problem.closed`. The entry is written first, and without it nothing is done. An act that is then refused has a second entry with the `error`. A `POST` from a page of another origin than `baseUrl` is refused.

No screen shows a sign-in, what a customer typed when they connected, or what is in a record.

## Style and words

No CSS is shipped. Pass `className`, and style by these attributes:

| Attribute | On | Values |
|---|---|---|
| `data-slot` | each part | `operations`, `heading`, `problems`, `problem-table`, `problem`, `detail`, `connections`, `search`, `connection-table`, `connection`, `stream-table`, `stream`, `confirm`, `log`, `log-table`, `entry`, `message`, `said`, `back`, `refresh`, `more`, `sync`, `close` |
| `data-state` | `message`, `stream`, `entry` | `loading`, `failed`, `empty`; the stream's state; `done`, `failed` |
| `data-cause`, `data-actor` | `problem` | as in [`problems`](problems.md#the-causes) |
| `data-status` | `connection` | `active`, `needs_reauth` |
| `data-action` | `entry` | as in [`audit`](audit.md) |

`OPERATION_WORDS` has every text by its key. Pass `words` with the ones to change, in any language:

```tsx
<Operations base="/api/operations" words={{ 'view.problems': 'Probleme', 'actor.customer': 'Der Kunde', 'log.invoice.sent': 'Rechnung verschickt' }} />
```

The last one names an action that your own app [added](audit.md#functions) to the log. Without words it is shown by its name. Times are in the reader's own time zone and format.

## Screens of your own

Everything the page shows comes from these, as JSON. The types are exported from `0-integrations/operations`.

| Route | Answers |
|---|---|
| `GET /problems` | `WatchedProblem[]` |
| `GET /connections?search=&status=&after=` | `Page<WatchedConnection>`, 50 at a time. Pass `next` as `after` for more. |
| `GET /connections/:id` | `ConnectionDetail` |
| `GET /log?connection=&before=` | `Page<AuditEntry>`, the last first. Pass `next` as `before` for more. |
| `POST /connections/:id/sync` | `{ moved }`, how many streams are read now |
| `POST /connections/:id/deletions` with `{ stream, count }` | `204`, or `409` with `deletions_changed` |
| `POST /connections/:id/problems` with `{ cause }` | `204`, or `404` with `problem_unknown` |

A refusal is `{ error }`: `operator_refused`, `origin_refused`, `connection_unknown`, or one of the above.

## Limits to know

- **They do not refresh by themselves.** Each screen has a button for it.
- **The list of connections is in no order a person would know,** since ids are random. Search it.
- **A search looks through every connection.** With hundreds of thousands it takes a moment.
