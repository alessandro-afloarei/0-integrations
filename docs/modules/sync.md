# `sync`

`0-integrations/sync` has two ways to keep a copy of a provider's records. [`syncWorker`](#syncworker) schedules, stores and retries for you, on your own Postgres. `sync` reads one list, and your job runner and your tables do the rest.

`sync(input)` runs a resumable, lease-guarded paged read of one operation inside your own job runner (cron, queue worker, or serverless function). It wraps [`client.walk`](client.md#a-walk-that-resumes), hands each page to `onPage`, and finishes any page in flight at `until`.

```ts
import { lockFrom } from '0-integrations/credentials';
import { sync } from '0-integrations/sync';

const issues = await db.issues(connectionId); // stored checkpoint + revision
const run = await sync({
  client: api,
  operation: 'issues.list',
  args: { teamId },
  from: issues.next,              // last saved Checkpoint, or null for a full pass
  lock: lockFrom(keys),           // reuses your handler's Keys store
  key: `${connectionId}:issues.list`,
  until: Date.now() + 4 * 60_000, // stop starting new pages after this epoch ms
  onPage: issues.save,            // atomic revision-checked write (see below)
});
// Returns 'busy', or { next, done }
```

## The one rule

Store an integer `revision` (starting at `0`) in the same row as your `Checkpoint` (`next`), and read it at startup as your expected revision. Inside `onPage`, upsert the page's records and save `next` in **one atomic write** that increments `revision` only if it matches your expected revision, then advance your local expected revision after each successful write. If 0 rows update, another run overtook this one: throw out of `onPage` so this run stops.

- **Why a revision instead of comparing `next`?** When a list finishes, `next` returns to `null` (or the same `since` bound), so a stalled run could see the same `next` value and overwrite newer data.
- **The page** is `{ records, raw, skipped, misread, next, done }`, the same page [`client`](client.md) yields from `walk`. With `lenient: true` a record whose trouble is only in optional fields [is kept without them](client.md#records-that-are-not-as-declared).
- **At-least-once delivery:** Upsert records by provider ID and never swallow write failures. Use the same revision check when resetting `next` to `null` after `from_invalid`.
- See [`examples/linear-sync/store.ts`](../../examples/linear-sync/store.ts) and [`examples/linear-sync/schema.sql`](../../examples/linear-sync/schema.sql) for a complete single-statement Postgres implementation (tested in [`e2e/postgres.e2e.ts`](../../e2e/postgres.e2e.ts)).

## Behavior & limits

- **Deadlines (`until`):** Measured on a monotonic clock from start; no new page starts after `until`. Non-finite values throw `TypeError('until_invalid')`.
- **Lease (`lock` + `key`):** Acquires a lease for remaining time + 4 minutes of slack, returns `'busy'` if held, and releases on exit. The lease avoids duplicate work; the revision check ensures correctness if a slow run outlives the lease.
- **Incremental sync (`since`):** Operations declaring [`since`](client.md#a-list-that-reads-only-what-changed) return a non-null `next` on completion only if a time bound is available. Run a periodic full pass (`from: null`) to catch deletions.
- **Errors:** Provider errors (including `rate_limited` with `retryAfterMs`), `from_invalid`, and `onPage` errors propagate as-is.

## Runner pattern

```ts
import { ProviderHttpError } from '0-integrations/errors';

const lock = lockFrom(keys);
queue.process('sync', async job => {
  const { connectionId, owner, teamId } = job.data;
  const api = await app.open(linear, connectionId, owner);
  if (!api) return;
  const issues = await db.issues(connectionId);
  try {
    const run = await sync({ client: api, operation: 'issues.list', args: { teamId }, from: issues.next, lock,
      key: `${connectionId}:issues.list`, until: Date.now() + 4 * 60_000, onPage: issues.save });
    if (run === 'busy') await queue.add('sync', job.data, { delay: 60_000 });
    else if (!run.done) await queue.add('sync', job.data);
  } catch (error) {
    if (error instanceof TypeError && error.message === 'from_invalid') await issues.reset();
    else if (error instanceof ProviderHttpError && error.retryAfterMs !== null) await queue.add('sync', job.data, { delay: error.retryAfterMs });
    else throw error;
  }
});
```

- **Cron script:** Loop over connections and break on `run === 'busy' || run.done`.
- **Serverless:** Set `until` to at least 4 minutes before the function timeout so the last page, DB write, lease release, and re-invocation finish cleanly.

## `syncWorker`

`syncWorker(config)` copies a connection's records into `integrations.records` in your own Postgres, keeps them fresh and marks the ones that were deleted. It runs inside your app: any number of processes can run it on the same database, and one stream is read by one of them at a time. A stream is one list of one connection, such as its contacts.

- **Full pass:** reads the whole list, over as many turns as it takes.
- **Changes pass:** reads only what changed since the last finished pass.
- **Turn:** one worker's work on one stream, about a minute at most before other streams go first.
- **Claim:** what keeps other workers off a stream during a turn. It runs out if the worker dies.
- **Bookmark:** where the next page starts, saved with each page. After a finished pass of a stream that reads changes, it is the time to read them from.
- **Sweep:** the end of a full pass, which marks the records that are gone as deleted.

Apply [`postgres-005.sql`, `postgres-006.sql`, `postgres-008.sql` and `postgres-009.sql`](postgres.md#migrations) first. The worker needs PostgreSQL 12 or later.

Give every process that calls `run` or `tick` on one database the same `sources`, `onChanges` and `keep`. A process without `onChanges` saves changes that are then never handed over. One that lacks a source blocks that source's streams for 15 minutes at a time.

```ts
import { pipedrive } from '0-integrations/catalogue/pipedrive';
import { catalogueSource, syncWorker } from '0-integrations/sync';

const crm = catalogueSource(pipedrive, {
  contacts: { operation: 'persons.list' }, companies: { operation: 'organizations.list' }, deals: { operation: 'deals.list' },
});

const worker = syncWorker({ app, store, query, sources: [crm], // your handler, its connection store and your Query
  onError: (error, at) => { report(error, at); } });           // your error reporting
await worker.enable(connectionId, owner);                      // once per connection, after it is connected
await worker.run(signal);                                      // in a long-running process, until the signal aborts
```

Always pass `onError`: when `run` cannot claim a stream, as without `postgres-005.sql`, it keeps trying and reports the error only there. Without `postgres-006.sql` no pass can end, which it reports there too. Without `postgres-008.sql` the streams that are there go on, and `enable` fails.

- **`app`, `store`, `query`:** the [`handler`](handler.md) that has the provider in its `entries`, the `ConnectionStore` it uses, and the [`Query`](postgres.md#setup) for the database with the two tables.
- **`sources`:** one source per provider. `catalogueSource(entry, streams, { minIntervalMs? })` builds one from paged operations of a [catalogue entry](catalogue.md). A stream takes `args`, which win over the ones given to `enable`, and `stable: true` (see [Deletions](#deletions)). An operation that is not paged throws `stream_unpaged`. [`hubspotCrm()`](hubspot.md#sync), [`pipedriveCrm()`](pipedrive.md), [`salesforceCrm()`](salesforce.md), [`attioCrm()`](attio.md#crm-sync) and [`closeCrm()`](close.md) are ready sources, and [`crmRecord`](crm.md) reads their records in one shape.
- **Names are checked as you write them:** the operation and the `args` in `catalogueSource`, the streams given to `enable`, `syncNow`, `restart` and `confirmDeletions`, and the `provider` and `stream` in `onChanges` are those of your `sources`, so a misspelt one does not compile. A name that is only known as text compiles, and is checked when it is used. `disable` takes any name, for a stream that is no longer in `sources`.
- **A source of your own:** `Source` is its type, and `Source<typeof entry, 'contacts' | 'deals'>` has the names of its streams checked too. Yield `done: true` only after the whole list was read, and throw otherwise: whatever a full pass did not yield counts as gone.
- **Kinds of record that only some accounts have:** a source with `custom(object)` answers the stream `custom:<object>` for any name it takes, and `undefined` for others. [`hubspotCrm()` and `salesforceCrm()`](crm.md#records-of-a-customers-own-kind) have it for the objects a customer made. Such a stream starts only when `enable` names it.
- **`run(signal)`:** on abort it claims nothing more, saves the page each running turn is on, and resolves. A page whose request is waiting for a retry finishes that wait first: up to the entry's `retry.maxWaitMs`, 60 seconds by default.
- **Record ids:** each item must have its id in `id`, at its top level: a whole number, or text of 1 to 512 characters.

### Read the records

| Table | One row per | What you read there |
|---|---|---|
| `integrations.records` | record | `connection_id`, `stream`, `id`, `tenant_id`, `payload`, `first_seen_at`, `changed_at`, `deleted_at` |
| `integrations.syncs` | connection and stream | `tenant_id`, `owner_id` and `provider`, in a join. For its health use [`status`](#states-and-reasons). |

`payload` is the item as the source hands it over, minus what `jsonb` cannot hold (NUL characters and broken surrogates). `catalogueSource` hands over the provider's JSON as it came, and `hubspotCrm` leaves out empty properties. With `keep: false` it is null. `changed_at` moves when a record is new, has changed, was deleted or came back. A deleted record keeps its row, with `deleted_at` set and `payload` null.

```sql
select id, payload, deleted_at, changed_at from integrations.records
where connection_id = $1 and stream = $2 and changed_at >= $3
  and (payload is not null or deleted_at is not null) -- leaves out live records with no saved payload
order by changed_at;
```

While a change is being handed to `onChanges`, and after that failed, the row keeps the last payload that was saved. The filter keeps such a record. It leaves out one with no saved payload: a new record, or one back from a deletion, whose hand-over is not finished. After you change `keep` from `false` to `true`, it also leaves out every record that has not changed since. If you read a full snapshot with this filter, do not treat the missing rows as gone.

With `keep: false` every payload is null, so filter with `(hash <> '' or deleted_at is not null)` instead. It leaves out every live record whose hand-over is under way or failed, a failed hand-over of a deletion included.

`changed_at` is the time the write began, so a row can become visible just after one with a later time. Start `$3` a little before the last `changed_at` you read, and expect some rows twice.

`integrations.records` has no owner and no provider. Join `integrations.syncs` for them, and only read from it:

```sql
select r.id, r.payload, s.provider from integrations.records r
join integrations.syncs s on s.connection_id = r.connection_id and s.stream = r.stream
where s.tenant_id = $1 and s.owner_id = $2 and r.stream = $3 and r.payload is not null;
```

A query over a whole tenant mixes the records of different owners' connections unless it filters on `owner_id` like this.

You may delete rows that have `deleted_at` set, once everything that reads the table has seen the deletion. They hold no payload, and the worker does not need them. A record that comes back is `new` either way.

### Switch off fields and kinds of record

What a customer does not want you to hold need not reach your database. Name the kinds of record to sync in `streams`, and the fields to leave out in `omit`:

```ts
await worker.enable(connectionId, owner, { streams: ['contacts', 'deals'], omit: { contacts: ['phone', 'custom_fields.salary'] } });
```

- **A field that is off** is taken out of every record before it is compared, stored or handed to `onChanges`. The provider still sends it. To not ask for it either, give [`hubspotCrm({ properties })`](hubspot.md#sync) or [`salesforceCrm({ fields })`](salesforce.md) a list.
- **Switched off later,** it is erased from the stored records before `enable` returns. If `enable` throws half way, the stream's next turn erases it. The stream then starts over, and each record that had the field is handed to `onChanges` once more without it, so that you can clear your own copy.
- **It is kept with the connection,** for every process, and `status()` shows it as `omit`. A stream that a later `enable` does not name in `omit` keeps its list. An empty list switches all its fields on again, and the next full pass fills them in.
- **A path** is written as [`crmRecord`](crm.md#a-customers-own-fields) and `crmFields` have it: `tier` in HubSpot, `Tier__c` in Salesforce, `custom_fields.<key>` in Pipedrive. Elsewhere it starts at the top of the record: `address.city`. A path into a list leaves out the whole list. A name that no record has changes nothing and is no error, so take the names from a stored record or from `crmFields`.
- **One thing can be in several fields.** HubSpot has a phone number in `phone` and `mobilephone`, and Salesforce repeats `MailingCity` in `MailingAddress`. Name each.
- **`id` stays:** a record cannot be stored without it. An empty path and `id` throw `omit_invalid: <stream>`.
- **A change of that field alone** still counts as a change when the provider moves another field with it, such as the time of the last update.
- **A kind of record that is already stored** is erased with `remove(connectionId, owner, ['notes'])`, while the others go on. Name the kinds that stay in each later `enable`, which without `streams` starts all of them.
- **A page in flight** can still reach `onChanges` with the field after `enable` returns, as with [other changes](#operating-it). It is not stored.
- **Before the first use** let every worker process run this version: an older one stores every field.

### Get each change in your code

Pass `onChanges` to be handed every change before it is saved:

```ts
const worker = syncWorker({ app, store, query, sources: [crm],
  onChanges: async ({ connectionId, stream, records, deleted }) => {
    if (records.length) await db.upsert(connectionId, stream, records); // [{ id, raw, kind: 'new' | 'changed' }]
    if (deleted.length) await db.remove(connectionId, stream, deleted); // ids, at most 1,000 per call
  },
  onEvent: event => { log.info(event); },
  onError: (error, at) => { report(error, at); },  // at: { connectionId, stream }, absent before a stream is claimed
});
```

One of the two lists is empty in every call: `deleted` for a page, `records` for a deletion. A write that rejects an empty list would fail the stream as `destination_failed`.

The page is saved after `onChanges` returns. If it throws, the bookmark stays where it was and the page comes again. With `keep: false` the worker stores ids and hashes with no payload. It then needs `onChanges` (`on_changes_required`).

Adding `onChanges` to a worker that has already synced does not hand over the records already stored, and neither does `restart`. [`remove` and `enable`](#operating-it) the connection again.

### Defaults

| What | Default | Change it with |
|---|---|---|
| Read changes, where the stream can | Every 5 minutes | `enable`: `every`, in seconds |
| Read the full list, where the stream cannot read changes | Every hour | `enable`: `every`, in seconds |
| Full pass of a stream that reads changes | Every 24 hours | `enable`: `fullEvery`, in seconds |
| Shortest schedule | 1 minute | Fixed |
| Turn, after which a long read lets other streams go first | 1 minute | `turnMs` |
| Claim, after which another worker takes over from one that died | 5 minutes | `claimMs` |
| Lookback of a changes pass, for a provider that shows a change late | 5 minutes | `lookbackMs` |
| Streams at once in one `run` | 4 | `concurrency`, at least 1 (`concurrency_invalid`) |
| Wait when nothing is due | 1 second | `pollMs` |
| Share of a stream's live records that may be deleted without asking | `0.2` | `holdShare`, a fraction from 0 to 1 (`hold_share_invalid`) |

A catalogue stream reads changes when its operation declares [`since`](client.md#a-list-that-reads-only-what-changed), as Pipedrive's three lists do. If its `args` hold a filter of your own [where the time would go](client.md#a-list-that-reads-only-what-changed), every pass is a full one: give that stream an `every`, or it reads the whole filtered list every five minutes. The next run is counted from the end of the last one. `every` and `fullEvery` are whole seconds, at least 60, and `fullEvery` may not be shorter than `every`. Otherwise `enable` throws `every_invalid`. `fullEvery` is one day unless you pass it, so for an `every` above a day, pass both.

### Run a stream now: `syncNow`

`syncNow(connectionId, owner, streams?)` makes waiting streams due at once and returns how many it moved. A hundred calls make one run. A pass that is under way goes on as it is, and may be past what changed: the stream is read again 5 seconds after that pass ends, and counts as moved for the first call during the pass.

### Follow a provider's webhooks: `onDelivery`

With a source that reads its provider's webhooks, as [`pipedriveCrm()`](pipedrive.md#webhooks) and [`hubspotCrm()`](hubspot.md#webhooks) do, a change is stored seconds after it was made, not at the next scheduled pass. Give the handler's deliveries to the worker:

```ts
const app = integrations({ entries, baseUrl, store, keys, keySource, user, returnTo, onRevokeFailed,
  webhooks: { secrets: { pipedrive: env.PIPEDRIVE_WEBHOOK_AUTH }, onDelivery: delivery => worker.onDelivery(delivery) } });
const worker = syncWorker({ app, store, query, sources: [pipedriveCrm()] });
```

`onDelivery(delivery)` finds the connections to the account the delivery names, whoever owns them, and makes their streams that read that kind of record due 5 seconds later.

- **A burst is one run:** the deliveries of those 5 seconds, such as the hundreds of one bulk edit, are read by one pass.
- **During a pass:** a delivery that arrives while a pass of its stream is under way does not interrupt it. The stream is read again 5 seconds after that pass ends, so a change the pass was already past is stored then. After a long full pass, that is when it ends.
- **Keep the schedule:** a webhook can get lost. The next scheduled pass reads what it missed.
- **Deletions:** a webhook about a deletion does not delete the record. On a stream that reads changes, the woken pass is a changes pass, which never marks a deletion: that waits for the [full passes](#deletions).
- **Waits:** it does not cut short a wait that a provider or a failure asked for, nor one for a person (`reconnect_needed`, `stream_unknown`), which `syncNow` ends.
- **A connection's own address:** a delivery to [one](handler.md#a-webhook-address-for-each-connection) makes only that connection's streams due, whatever account it names. Where the source cannot read the delivery, those are all its streams that can read only what changed.
- **Other providers:** a delivery to the shared address of a provider whose source reads none changes nothing, so one `onDelivery` can take every entry's. For those, give each connection its own address, or find the connection yourself and call `syncNow`. [Salesforce has no webhook](salesforce.md#limits-to-know) for record changes.
- **Your own store:** it needs `connections.withAccount`, as `postgresStore` has. Without it `onDelivery` throws `store_account_lookup_missing`.
- **Who creates the webhook:** the worker, for a source that can, as [`pipedriveCrm()`](pipedrive.md#webhooks): give it `webhooks: { baseUrl, secrets }`, the handler's own `baseUrl` and `webhooks.secrets`. Your own store then needs `connections.withAccount` (`store_account_lookup_missing`). Before each full pass of a stream it has the source make sure that the account's webhook to `<baseUrl>/webhooks/<id>` is there, with the provider's first secret, or with [the account's own password](webhooks.md#a-password-per-account) made from it where the entry's webhook declares `account`. A failure goes to `onError` and the pass goes on. `remove` takes the webhook back, unless another connection to the same account is still synced.
- **A source of your own:** give it `wakes(body)`. It gets the delivery's JSON body, or `undefined` for one that is no JSON, and returns `[{ account, streams }]`: each account as the entry's `identify` names it, with the streams that may have changed. With `follow(client, { url, secret, account, signal })` and `unfollow(client, { url, account })` the worker creates and deletes the webhook too. `follow` is called before every full pass, so it must find what is there already.

### Cron and serverless: `tick`

Where no process stays up, call `tick` every minute instead of `run`:

```ts
export async function GET() {
  return Response.json(await worker.tick({ until: Date.now() + 40_000 })); // { turns }
}
```

`tick` runs due streams one after another and returns when none is left or `until` has passed. A page in flight at `until` is still finished, `onChanges` included, so leave room before the function's own time limit. Calls may overlap. If one is cut off, its stream goes on from the last saved page once the claim has run out.

### Deletions

Only a complete full pass can show that a record is gone. A changes pass never does.

- **Two passes:** a record is marked deleted when two complete full passes in a row miss it. With the defaults that takes up to about two days on a stream that reads changes, and two hours on one that does not.
- **One pass:** set `stable: true` on a `catalogueSource` stream only if the provider's paging keeps its order while records come and go. Then one complete full pass is enough.
- **Held:** a deletion of more than 20 records that is also more than 20% (`holdShare`) of the stream's live ones waits until you confirm it, or until a later full pass finds it under either limit. The stream is `held`, the event is `sync.deletions_held`, and new and changed records keep coming in.

To let a held deletion through, first show a person the count:

```ts
const [deals] = (await worker.status(connectionId, owner)).filter(({ stream }) => stream === 'deals');
if (deals?.state === 'held') await askPerson(connectionId, 'deals', deals.heldDeletions); // yours: keeps the count with the question
```

Later, when they agree, pass back the count they saw:

```ts
const confirmed = await worker.confirmDeletions(connectionId, owner, 'deals', countShown);
```

`confirmDeletions` returns `false` when the count is another one now, and while a pass is under way: read `status` and ask again. If more records turn out to be gone than were confirmed, nothing is deleted and the new count is held. The stream is read again 5 seconds after the confirmed deletion is done.

### States and reasons

`status(connectionId, owner)` returns one entry per stream: `stream`, `state`, `reason`, `pass`, `freshAsOf`, `nextRunAt`, `lastFullAt`, `live`, `deleted`, `heldDeletions`, `incomplete` and [`omit`](#switch-off-fields-and-kinds-of-record). `freshAsOf` is when the last finished pass began. It is `null` before the first one ends, and again after `enable` with other arguments. `pass` is `full`, `changes`, `sweep`, or `null` between passes. The type of `reason` is exported as `SyncReason`.

| State | Meaning |
|---|---|
| `idle` | Waiting for its next run. It has a `reason` when a turn failed before a pass started. |
| `syncing` | A pass is under way. It can wait between turns, with a `reason`. |
| `failing` | It keeps failing and is still retried. |
| `blocked` | It waits for a person, and looks again every 15 minutes. |
| `held` | A deletion waits for `confirmDeletions`. Reading goes on. |
| `disabled` | Stopped with `disable`. |

| Event (`onEvent`) | When |
|---|---|
| `sync.pass_completed` | A pass ended, with `pass` (`full` or `changes`) and the counts `changed` and `deleted`. |
| `sync.failing`, `sync.blocked` | The stream entered that state, with its `reason`. |
| `sync.recovered` | The trouble is over. |
| `sync.deletions_held` | A deletion is held, with its `count`. |

To have these sent to a service of your own, signed and retried, give [`eventOutbox`](events.md)'s `add` as `onEvent`. For one list of what is in trouble across all connections, see [`problemList`](problems.md).

### When something goes wrong

A failed turn keeps the pages it saved, and a later turn goes on from there. "Growing wait" starts at 15 to 30 seconds and doubles with each failure in a row, up to 30 to 60 minutes.

| Reason | What happened | What the worker does | What you do |
|---|---|---|---|
| `rate_limited` | The provider, or the shared pace, asked to wait. | Waits as long as it was told, at most a day, or a minute if it was told nothing. The state stays. | Nothing. Alert on `freshAsOf` in case it lasts. |
| `provider_unavailable` | A timeout, a network error or a `5xx`. | Growing wait. `failing` after 5 failures in a row. If only another process was refreshing the token: 5 seconds, not counted. | Nothing. |
| `access_denied` | The provider answered `403`: the account may not read this. | As for `provider_error`. | Have the customer give the account access, or switch the stream off. `onError` gets the provider's `detail`. |
| `provider_error` | The provider refused the request, or its answer was not valid. | Growing wait. At the third failure in a row it drops the bookmark, if it has one, and starts the pass over, because the bookmark may be what is refused. A bookmark that no longer fits the operation (`from_invalid`), or whose cursor repeats (`cursor_repeated`), is dropped at once. `failing` after 5 failures in a row, or the second time it starts over. | Read the provider's `status` and `detail` in `onError`. |
| `reconnect_needed` | The connection is `needs_reauth`, its grant was revoked, or the provider refused its key or token (a `401`). | `blocked`, with the bookmark kept. While the connection is `needs_reauth`, the provider is asked nothing. `open` marks it so when the sign-in check refuses the key too; a `401` from this list alone is tried again every 15 minutes. | Have the person reconnect, then call `syncNow`. |
| `stream_unknown` | This worker's `sources` do not have the stream. | `blocked`. Looks again every 15 minutes. | Add the stream to `sources` in every process, then call `syncNow`. Or `disable` it. |
| `id_missing` | A full pass began with a page on which no item has a usable `id`. | `failing` at once. Tries again every hour. | Use a source of your own that puts the id in `id`, then call `restart`. |
| `destination_failed` | `onChanges` threw. | `failing` at once. Growing wait, then the same page again. | Read the error in `onError` and repair the destination. `syncNow` does not shorten the wait. `restart` does, at the cost of a full pass. |
| `internal_error` | Anything else, such as a refused database statement. | Growing wait. `failing` after 5 failures in a row. | Read the error in `onError` and fix its cause. `syncNow` and `restart` act as for `destination_failed`. |

After a reconnect, call `syncNow` to resume at once. After `disconnect` or a deauthorization webhook, each of the connection's streams is erased with its records when it is next due, and `onChanges` is not told. To erase them all right away, call `remove`.

### The worker's functions

Every function but `run`, `tick` and `onDelivery` takes `connectionId` and `owner` first, and does nothing to another owner's streams.

| Function | What it does | Returns |
|---|---|---|
| `enable(connectionId, owner, { streams?, args?, omit?, every?, fullEvery? })` | Starts streams, all of the source's by default, or changes their schedule. `args` is per stream: `{ deals: { org_id: 7 } }`. `omit` [switches fields off](#switch-off-fields-and-kinds-of-record), per stream too. | `false` if the connection is not this owner's, has no source, or was disconnected meanwhile. Throws `stream_unknown` for a name in `streams` that the source does not have, or one in `args` or `omit` that is not among the streams it starts. |
| `disable(connectionId, owner, streams?)` | Stops streams and keeps their records and bookmarks. `enable` resumes them. | Nothing |
| `remove(connectionId, owner, streams?)` | Stops every stream, or the ones named, erases their syncs and records, and deletes the provider's webhook that the worker created once nothing uses it. [`onChanges` is not told](#operating-it). | Nothing |
| `syncNow(connectionId, owner, streams?)` | Makes waiting streams due now. | How many it moved |
| `onDelivery(delivery)` | Makes the streams a [provider's webhook](#follow-a-providers-webhooks-ondelivery) is about due in 5 seconds. | Nothing |
| `restart(connectionId, owner, stream)` | Starts a full pass from the first page, whatever the stream was waiting for. Unchanged records are not handed over again. On a disabled stream it drops the bookmark, and nothing runs until `enable`. | `false` if there is no such stream, `true` on a disabled one too |
| `confirmDeletions(connectionId, owner, stream, count)` | Lets a held deletion through. | `false` if it did not |
| `status(connectionId, owner)` | Reads the health of each stream. | One entry per stream |
| `tick({ until })` | Runs due streams, one at a time. | `{ turns }` |
| `run(signal)` | Runs due streams until the abort. | Nothing |

`enable` sets the whole schedule each time. An option you leave out goes back to its default, and leaving out `args` that the stream had counts as [other arguments](#operating-it). Only `omit` stays as it was where you leave it out.

### What it costs

- **Provider requests:** a quiet Pipedrive stream costs one request every 5 minutes and one read of the full list a day. A stream that cannot read changes reads its full list every hour.
- **Webhooks:** with `webhooks`, each full pass begins with one request for the account's webhooks. Each burst of deliveries about a stream costs one more pass, and each pass reads again what changed in the 5 minutes before the last one. An account whose records change all day is asked for a pass every few seconds.
- **Pace:** when the entry or the source has a request interval and your `keys` have `pace`, each provider request costs one round trip to that store, and all streams of one connection share the interval. Without `pace`, each stream paces itself, and together they can exceed the provider's limit.
- **Your database:** a changes pass normally writes nothing for a record that did not change. A full pass writes a small update for every record it finds.

### Limits to know

#### Delivery to `onChanges`

- **At least once:** the same records can arrive again. Insert or update on both `new` and `changed`: a record can arrive as `changed` that your app never saw as `new`.
- **Unknown deletions:** a deletion can arrive for an id your app was never given. Treat it as nothing to do.
- **Keep it short and safe to repeat:** the worker renews its claim while `onChanges` runs. If the process is blocked, or cut off from the database, for longer than the claim time, another worker can take the stream, and your app can end with an older version of a record.
- **Two writes:** with `onChanges` set, each new or changed record is written twice per page. A live row whose `hash` is empty is being handed to your app, as a change or as a deletion, or that hand-over failed, or it had a [field erased](#switch-off-fields-and-kinds-of-record) and has not been read again. Its `payload`, if any, is the last version saved. A deleted row can keep an empty `hash`.
- **Calls that never return:** an `onChanges` or a database call that never returns keeps its stream, and keeps `run` from resolving. Give both a timeout.
- **Errors:** what `onChanges` throws, the provider's error behind `provider_error` and `access_denied` and unexpected errors reach `onError`. So does a `401` behind `reconnect_needed`, whose `status` and `detail` can show that the refusal is not about the key, as for an endpoint the account has turned off. Such an error can quote part of a record, as a database error can, so send it only where record data may go. Events carry ids, counts and reasons only.

#### Deletions that wait or are missed

- **Partial passes:** a pass that did not reach the end deletes nothing.
- **A hold belongs to its full pass:** nothing can be confirmed while a later full pass runs, and the hold of that pass has its own count. Only the number is compared: the same count confirms a later hold, even one of different records. Show the person the current hold again. Changing the stream's arguments drops the hold.
- **Restored records:** a pending deletion acts on what the last complete full pass saw. A record restored at the provider in between, and not read since, is deleted. It comes back as `new` with the next pass that reads it.
- **Not stated stable:** every catalogue stream without `stable: true`, HubSpot's and Salesforce's apart from HubSpot's stages, Attio's apart from its owners and stages, and Close's apart from its stages, need two full passes in a row to mark a record.
- **`incomplete: true`:** since the last full pass started, an item had no usable id. Such an item is neither stored nor handed to `onChanges`. A full pass that reads one checks no deletions. No event is sent for it, so watch it in `status()`.
- **A hold with such an item:** the stream stays `held`, and cannot be confirmed after a later full pass, until a full pass finds a usable id on every item.

#### Health

- **Alert on `freshAsOf`, not only on the state:** a provider that answers "slow down" forever keeps the stream `syncing` with the reason `rate_limited`. Check `status()` every few minutes, not on each request: it counts every record of the connection, which can take about half a second on a million of them.
- **A pass that keeps starting over:** the stream turns `failing` with `provider_error`. On a once-a-day schedule it can show `sync.failing` and `sync.recovered` about once a day while the cause persists.
- **A list that loops:** a provider whose list loops over more pages than one turn reads is not detected. `freshAsOf` stops moving.
- **Failures while `failing`:** a new failure on a stream that is already `failing` sends no event. `status()` shows its reason.

#### Operating it

- **`syncNow` respects waits:** it does not cut short a wait that a provider or a failure asked for. It does move a stream that waits for a person (`reconnect_needed`, `stream_unknown`).
- **Changes wait for the running turn:** `restart`, `disable`, `confirmDeletions` and `enable` with other arguments take effect when that turn lets go, or when its claim runs out, which after a worker died can take the whole claim time. `disable` can return and your app still receives the page that was in flight.
- **Other arguments:** `enable` with other `args`, or another list in `omit`, starts the stream over. It also rewrites every live record the latest full pass has not reached, which is most of a large stream if one was under way.
- **An argument the list does not have** stops the stream before its next request, with the reason `internal_error`, and `onError` gets `param_unknown: <name>`. What is stored stays. Call `enable` with the right name to go on.
- **Narrower arguments delete:** a stream's `args` are a filter. If you narrow them, in `enable` or in `catalogueSource`, every record outside the new filter counts as gone. It is marked deleted after the usual full passes, unless the hold catches it.
- **`remove` does not tell `onChanges`:** the rows vanish from the table with no `deleted_at`, and a page that was in flight can still reach your app after `remove` returns. Clear your own copy after `remove`, once running turns have ended.
- **`remove`, then `enable`:** let running turns end before you enable the connection again. If `remove` fails with a deadlock error, call it again.
- **All streams disabled:** if every stream of a connection is disabled and the connection is disconnected, in either order, no worker can find its records. Call `remove`.
- **Changing `keep`:** from `false` to `true` does not fill the payloads of unchanged records, and from `true` to `false` does not erase them. For either, call `remove` and `enable` the connection again.
- **Shared pace:** each provider request on a paced connection costs one round trip to the store, and the source's interval sets the speed of a first sync.
