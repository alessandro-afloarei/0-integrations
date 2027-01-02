# `audit`

`auditTrail` (`0-integrations/audit`) keeps who connected an account, who read, changed or deleted something in it, and who removed it. When a customer's security team asks who touched their CRM last month, there is an answer.

```ts
import { auditTrail } from '0-integrations/audit';

const trail = auditTrail({ query, onError: (error, lost) => { report(error, lost); } }); // your Query and your error reporting

const app = integrations({ /* ... */ onEvent: trail.onEvent, onCall: trail.onCall });

// Say who is calling, where it is not the sync worker:
const api = await app.open(hubspot, connectionId, owner, { actor: `user:${userId}` });

await trail.list(tenantId, { connectionId });
// [{ id: '812', at: '2027-01-02T08:41:07.120Z', tenantId, ownerId, actor: 'user:42', purpose: 'call', action: 'data.deleted', provider: 'hubspot', connectionId,
//    operation: 'contacts.delete', times: 1, error: null }, …]
```

Apply [`postgres-010.sql`](postgres.md#migrations) first. It adds `integrations.audit`. To give one event to several functions, call each: `onCall: call => { void trail.onCall(call); void problems.onCall(call); }`.

## What is kept

| `action` | When | `actor` |
|---|---|---|
| `connection.connected`, `connection.reconnected` | A person signed in to the provider. | The owner. |
| `connection.disconnected` | The connection was removed. | The owner on the handler's own route. For `app.disconnect(id, owner, { actor })`, whom you name. |
| `connection.deauthorized` | It was removed at the provider, which said so by webhook. | `null` |
| `connection.needs_reauth` | The provider no longer accepts the sign-in. | `null` |
| `data.read`, `data.written`, `data.deleted` | A call to the provider. | Whom you name to `app.open`. |

- **`actor`** is a text of yours: a person, an assistant (`assistant:claude`), a job. Where you name nobody it is `null`, and `ownerId` says whose connection it was. Name one wherever someone other than the owner can use a connection.
- **`operation`** is the call as the entry names it, such as `contacts.list`, or the method of a [raw call](client.md#raw-calls). Whether it reads, changes or deletes is what the entry says, and for a raw call it goes by the method: `GET` and `HEAD` read, `DELETE` deletes, any other changes.
- **`purpose`** is `sync` for the [sync worker](sync.md#syncworker), and `call` for your own calls.
- **`error`** is the [code](errors.md) a call failed with. With `unavailable` a change may have been made all the same. A call that was never sent is not kept.
- **Changes are written at once,** each on its own. **Reads are counted** for a minute and written as one entry per actor, connection and operation, with `times`, since a sync or an assistant can make hundreds.
- **`at`** is when it happened. Entries are listed in the order they were written, which can differ for two at the same moment, and for reads, which are written a minute later.
- **It never holds what was read or written:** no record, argument or token. It says that `contacts.get` was called, not for which contact.

## Functions

- **`list(tenantId, { connectionId?, actor?, since?, before?, limit? })`** gives one tenant's entries, the last written first, 100 unless you say and at most 1,000. For the next page give the last `id` you have as `before`. A missing or empty tenant throws `tenant_invalid`, a wrong number `limit_invalid`, something that is no id `before_invalid`.
- **`listAll(filter?)`** gives those of every tenant. It is for your own team: check who is asking before you answer with it.
- **`add({ tenantId, action, ownerId?, actor?, connectionId?, provider?, operation?, error?, at? })`** keeps an act of your own app, and rejects when it could not be written. The library does not see who switched a sync on, who confirmed a deletion, or who said yes to an [assistant's call](approvals.md), so add those where your app handles them:

  ```ts
  await worker.enable(connectionId, owner, { streams: ['contacts'] });
  await trail.add({ tenantId: owner.tenantId, ownerId: owner.ownerId, actor: `user:${userId}`, action: 'sync.enabled', connectionId, provider: 'hubspot', operation: 'contacts' });
  ```

- **`flush()`** writes the reads counted so far, and waits for every entry that is being written. Call it before a process ends, and at the end of a serverless request, or give `holdMs: 0` to write each read at once. `holdMs` is how long reads are counted, in milliseconds, up to an hour.
- **`onError(error, lost)`** gets the entries the library could not write, so that you can keep them elsewhere. For one you gave to `add`, the call rejects instead.

## Keep it from being changed

The library only ever adds rows. To make sure that nothing else changes them, connect `auditTrail` with a role that may do no more, and remove old entries with another:

```sql
grant usage on schema integrations to audit_writer;
grant select, insert on integrations.audit to audit_writer;
-- as an administrator, on your own schedule:
delete from integrations.audit where at < now() - interval '400 days';
```

## Limits to know

- **An entry is written just after what it reports,** and the call does not wait for it. A process that dies in that moment loses the entry, and up to a minute of counted reads. If you must be able to prove that nothing is missing, log at the database or the network too.
- **`actor` is what your app says.** The library cannot check it. Take it from your own session, and never from a request.
- **Entries outlive the connection,** on purpose, and name people by the ids you use. [`personalData`](personal-data.md) erases them when a person or a customer asks.
- **The modules with a client of their own,** such as [`exa`](exa.md) or [`lusha`](lusha.md), are not seen.
