# `redis`

`redisKeys(command)` from `0-integrations/redis` is the [handler](handler.md)'s `Keys` on Redis: the refresh lock's
lease, the sign-ins in flight and the webhook deliveries seen, kept as keys that expire. It is keys only. Connections
stay in a `ConnectionStore`, on Postgres ([postgres](postgres.md)): there is no Redis store for connections. The app
passes its own client as one function, `Command`: the library holds no client and no connection.

## Your client, as one function

`Command` is `(args) => Promise<reply>`: a command and its arguments, as strings, answering the server's reply. The
lines below are for a client of a single server. With `ioredis` (its `call`, which sends any command):

```ts
const command: Command = args => redis.call(...args);
```

With `redis` (its `sendCommand`):

```ts
const command: Command = args => client.sendCommand(args);
```

A command whose reply was lost with its connection must reject, never be sent again. Sent again, a take answers
`null` for the key it already deleted and an add reads its own key as taken: nobody gets a second lock, but a sign-in
in flight must be started again. `redis` rejects such a command by default. `ioredis` sends it again once it
reconnects, unless it is created with `autoResendUnfulfilledCommands: false` (the command rejects once the connection
is back) or `maxRetriesPerRequest: 0` (it rejects as the connection drops); either one is enough.

Then the handler's `keys`, beside the store on Postgres ([quickstart](handler.md#quickstart)):

```ts
import { postgresStore } from '0-integrations/postgres';
import { redisKeys } from '0-integrations/redis';

const store = postgresStore(query);
const keys = redisKeys(command);
```

Both clients answer as the adapter reads them by default: `OK` as the string `'OK'`, a bulk string as a string and a
nil as `null`. A client set to answer buffers (`ioredis`'s `callBuffer`, a `redis` client whose type mapping turns
strings into `Buffer`s) answers another type, and every other reply the adapter does not expect is thrown as
`redis_reply_unexpected`, naming no key and no value, never read as a key that is absent: a lock that reads free by
mistake is the failure it avoids. A client's own error is thrown as the client throws it, and a client may attach the
command's arguments to it (a lock's token, the state of a sign-in in flight): scrub them before you log it.

## The commands

`add` is one `SET key value NX EX seconds`: kept only if no live key is there, expiring after its seconds. `take` is
one script, run on the server with `EVAL` and naming its one key, that reads the key and deletes it, with a value only
when the kept value equals it: nothing runs between the read and the delete, so of two takes at once one gets the
value, and a release with another holder's token removes nothing. The commands need Redis 2.6.12 or later, the version
that added `NX` and `EX` to `SET` ([SET](https://redis.io/docs/latest/commands/set/); `EVAL` is from 2.6.0). A take
without a value runs the same script rather than `GETDEL`, which needs 6.2.

## The prefix

Every key is sent under `integrations:`, so the library's keys (`lock:…`, `connect:…`, `webhook:…`) never meet the
app's own in a shared Redis. `redisKeys(command, prefix)` sends them under another.

## Expiry

A key's time is the server's: `EX` sets it, and Redis treats a key past its time as absent to every command, so the
next add replaces it. The app's clock plays no part, and nothing needs sweeping.

## Clusters and replicas

Each command names one key, declared as the script's key. The lock is one key on one primary: a lease of its own random
token, which another holder's release never removes and which expires by itself. It is not a lock across several
independent servers. Send the commands to a primary, never to a replica: both write. Redis replicates to replicas
asynchronously, so a primary that fails over before a key reached its replica loses it: another holder can take the lock
while the first still works, a delivery can be handled twice, and a sign-in in flight ends in `state_mismatch`. A key
goes before its time with the same outcomes when Redis
[evicts](https://redis.io/docs/latest/develop/reference/eviction/) it to stay under its memory limit, which every
`maxmemory-policy` but `noeviction` can do to these keys (each has a time, so the `volatile-*` policies reach them too),
and when a server without [persistence](https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/)
restarts. So run it on a Redis whose policy is `noeviction`, where a full server refuses the add with an error, which is
thrown, and with persistence if a restart must keep these keys. The refresh reads the token again when a provider
refuses a refresh token the winner already spent, which covers a lock lost in any of these ways.

## Testing your Redis

`checkKeys(redisKeys(command))` ([testing](testing.md)) runs the same contract the library's own suite runs against a
Redis server, under keys of a random prefix, so a shared server will do.

## What is not here

- No connection store: connections stay on Postgres.
- No client and no pool: your client sends the commands.
- No lock across several servers: one key on one primary.
