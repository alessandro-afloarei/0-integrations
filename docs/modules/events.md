# `events`

`eventOutbox` sends the events of the [handler](handler.md) and of the [sync worker](sync.md#syncworker) to addresses of your own, signed, and tries again for a day when one does not answer. A service that is down for an hour misses nothing.

```ts
import { eventOutbox } from '0-integrations/events';

const events = eventOutbox({ query, onError: (error, at) => { report(error, at); }, // your Query and your error reporting
  receivers: [{ url: 'https://ops.example.com/integrations-events', secret: env.EVENTS_SECRET, types: ['sync.failing', 'sync.deletions_held', 'connection.needs_reauth'] }] });

const app = integrations({ /* ... */ onEvent: events.add });
const worker = syncWorker({ app, store, query, sources, onEvent: events.add });
await events.run(signal); // in a long-running process, until the signal aborts
```

Apply [`postgres-007.sql`](postgres.md#migrations) first. It adds `integrations.outbox`, where an event waits until each receiver has it.

- **`receivers`:** each has a `url`, the `secret` it checks the events with, and the `types` it wants: all of them when left out. The secret is `whsec_` followed by base64, as [Standard Webhooks](https://www.standardwebhooks.com) has them: make one with `'whsec_' + randomBytes(32).toString('base64')`. A URL that is no `http` or `https` address, or that has a user or a password in it, throws `receiver_url_invalid`, one given twice `receiver_duplicate`, another form of secret `receiver_secret_invalid`.
- **`add(event)`:** give it as `onEvent` to `integrations()`, to `syncWorker()` or to both. It saves the event once for each receiver that wants its type. The events are those of [`IntegrationEvent`](handler.md#the-config), of [`SyncEvent`](sync.md#states-and-reasons) and of [`ProblemEvent`](problems.md#functions): they name connections, streams and counts, and never hold a record or a secret.
- **`run(signal)`** sends what is due, four at a time, until the signal aborts, then lets each request under way end. Any number of processes can call it on one database: each event goes to one of them at a time.
- **`tick({ until })`** sends what is due, one after the other, and returns `{ deliveries }`: for cron and serverless, as the worker's [`tick`](sync.md#cron-and-serverless-tick). A request under way at `until` is still finished, so `tick` can return up to `timeoutMs` later: leave that room before the function's own time limit, or lower `timeoutMs`. If a call is cut off, its event is sent again once the claim has run out, half a minute after `timeoutMs`.
- **`timeoutMs`, `pollMs`:** how long a receiver has to answer, 15 seconds unless you say, and how long `run` waits when nothing is due, 1 second. Each is a whole number of milliseconds from 1 to 2,147,483,647, or the call throws `timeout_invalid` or `poll_invalid`.
- **`onError(error, at?)`** gets an event that was given up, as `event_undelivered: <why>` with `at: { id, receiver, type }`, and a database error that kept an event from being saved or sent, without `at`.

## What a receiver gets

A `POST` with a JSON body and the three headers of Standard Webhooks:

```http
POST /integrations-events
content-type: application/json
webhook-id: 0f8c7c1e-7c0e-4f0a-9d3b-0a4f3f1f6f0e
webhook-timestamp: 1798650000
webhook-signature: v1,K5oZfzN95Z9UVu1EsfQmfVNQhnkZ2pj9o9NDN/H/pI4=

{"type":"sync.pass_completed","timestamp":"2026-12-30T18:20:00.000Z","data":{"type":"sync.pass_completed","connectionId":"…","tenantId":"…","ownerId":"…","provider":"hubspot","stream":"contacts","pass":"changes","changed":3,"deleted":0}}
```

- **`data`** is the event as `onEvent` got it, and `timestamp` is when it was saved.
- **To check it,** use any Standard Webhooks library with the receiver's secret, or this library: `verifyWebhook({ kind: 'standard' }, { method, url, headers, rawBody }, secret)` from [`0-integrations/webhooks`](webhooks.md). The signature is over the id, the time and the body, so check it on the bytes received, before parsing.
- **Answer 2xx within 15 seconds** once the event is safe with you. Any other answer, a redirect, or no answer in that time counts as a failure.
- **Expect an event twice.** A try whose outcome could not be written is made again. `webhook-id` is the same for every try of an event, and for every receiver of it: keep the ids you have handled.
- **Expect them out of order.** A later event can arrive before an earlier one that is being tried again.

## When a receiver does not answer

| Try | Wait before it |
|---|---|
| 2nd | 5 seconds |
| 3rd | 20 seconds |
| 4th | 80 seconds |
| 5th, 6th, 7th | about 5, 21 and 85 minutes |
| every one after | 4 hours |

- **For a day:** an event whose next try would come more than 24 hours after it was saved is given up. Its row stays in `integrations.outbox` with `failed_at` and `last_error`, and `onError` is told once.
- **Send a given-up event again** with `update integrations.outbox set failed_at = null, next_try_at = now() where id = $1 and receiver = $2`. It gets one more try. Delete the rows you have dealt with: nothing else removes them.
- **Its other events wait with it:** while a receiver fails, the events for it that are due wait up to a minute at a time, so that another receiver's are not kept waiting behind them, and never past the end of their own day, when each gets its last try. Once it answers again, each goes out as it comes due.
- **A receiver you remove** from `receivers` has its waiting events given up at the next try, with `receiver_unknown`. To change a receiver's secret, change it in `receivers`: the next try signs with the new one.

## Limits to know

- **An event is saved just after what it reports.** The handler and the worker call `onEvent` once the thing has happened and do not wait for it. A process that dies in that moment, or a database that refuses the insert, loses the event: the second goes to `onError`. The connection's status and the worker's [`status`](sync.md#states-and-reasons) stay the place to read what is true now.
- **Receivers are your own services,** set in code. There is no receiver per customer.
- **A wrong address looks like a receiver that is down.** A host that does not resolve, an address nothing listens at, or a port that `fetch` refuses to call (6000, for one): each try is kept as `unreachable` in `last_error`, and `onError` hears of it only when the event is given up, a day later. When you add a receiver, check that an event arrives, and watch `integrations.outbox` for rows with `attempts` above 0.
- **A receiver's address is called as you give it.** The outbox follows no redirect and does not check where an address leads.
- **Nothing here has run against a receiver in production yet.** The tests check the signature with this library's own verifier and with one made by hand from the specification.
