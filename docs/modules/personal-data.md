# `personal-data`

Privacy law gives people the right to have what you hold about them, and to have it erased. `personalData` (`0-integrations/personal-data`) does both for what the library holds, for one person or for a whole customer.

```ts
import { createWriteStream } from 'node:fs';
import { personalData } from '0-integrations/personal-data';

const data = personalData({ app, query, worker }); // your handler, your Query, and your sync worker if you have one

// "What do you have about me?"
const file = createWriteStream('export.ndjson');
for await (const item of data.export({ tenantId, ownerId })) file.write(`${JSON.stringify(item)}\n`);

// "Delete it."
await data.erase({ tenantId, ownerId }); // { connections: 2, syncs: 0, records: 0, problems: 1, audit: 31, events: 0 }

// A customer who leaves:
await data.erase({ tenantId });
```

Leave out `ownerId` for everyone of the tenant. An `ownerId` that is passed but missing or empty throws `owner_invalid`, and a tenant `tenant_invalid`: an id that got lost on the way never means everyone.

## What is erased, and what an export has

| `kind` | What it is | Whose |
|---|---|---|
| `connection` | The connected accounts. An export leaves the sign-in itself out. | The owner's |
| `sync`, `record` | The synced streams, and every record copied from the provider. | Those of their connections |
| `problem` | The [problems](problems.md) of their connections. | The owner's |
| `audit` | The [audit trail](audit.md): what was done with their connections, and what they did themselves with a colleague's, where your app names them to `actor` by the same id. | Both |
| `event` | [Events](events.md) still waiting to be sent, or given up. | Those about their connections |

An erase goes through these steps:

1. The sync worker's `remove` stops each stream, erases its records and takes back the webhook it made at the provider. That is why it needs the worker, and why `syncs` and `records` then count 0.
2. Their records, problems, audit entries and events go.
3. `disconnect` gives the sign-in back to the provider and deletes the connection. A provider that does not take it back goes to the handler's `onRevokeFailed`, and the connection is deleted all the same.
4. What came in meanwhile goes, such as the records of a stream that was being read, and then the streams.
5. It looks again, for a sign-in that was made meanwhile, until there is none. After five rounds it gives up with `erase_unfinished`: keep the person from signing in first.

## Good to know

- **After an error, call it again.** What was erased stays so, what is left is still known as theirs, and the next call does the rest.
- **A customer's key stays.** It is a row of `integrations.tenant_keys` with the tenant's id and random bytes, and nothing is sealed with it any more. Once the account is closed for good, delete it: `delete from integrations.tenant_keys where tenant_id = $1`. A sign-in under way at that moment could not be opened again, so an erase does not do it by itself.
- **Call it once more when the day is over.** Its own steps are reported to your `onEvent` and `onCall`, and the audit trail and the list of problems write those just after it. Reads that the audit trail was still counting come later too, unless you call its `flush` first.
- **`keepAudit: true`** leaves the audit trail as it is, where a law has you keep it for longer. Decide that with whoever advises you.
- **It needs Postgres,** and for a whole customer `connections.all` in [a store of your own](handler.md#your-own-store). Tables that your app does not have are passed over. The role needs `delete` on all of them, which an [audit trail of its own role](audit.md#keep-it-from-being-changed) does not have: give `personalData` a `query` of a role that does, or pass `keepAudit`.

## What it does not reach

- **Your own copies:** what your `onChanges` wrote, your logs, your traces, and the events already sent to your receivers.
- **The provider's side:** it deletes nothing in the customer's account.
- **Backups of the database,** until they run out.
- **Assistants a person signed in:** end those with [`signOut`](mcp-auth-server.md#ending-a-sign-in).
- **People who are in a customer's records,** such as a contact in their CRM. That request is the customer's to answer, in the CRM. Once the contact is deleted there, the [next full passes](sync.md#deletions) delete it here.
