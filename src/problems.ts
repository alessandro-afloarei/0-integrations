import type { ConnectionCall, IntegrationEvent, Owner } from './handler.js';
import { observe } from './http.js';
import type { Query } from './postgres.js';
import { iso, type Time } from './sync-store.js';
import type { SyncEvent, SyncReason } from './sync.js';

export type ProblemCause = SyncReason | 'deletions_held';
/** Who can end it: the customer whose account it is, you, or only the provider. */
export type ProblemActor = 'customer' | 'app' | 'provider';
export type Problem = {
  connectionId: string; tenantId: string; ownerId: string; provider: string;
  cause: ProblemCause; actor: ProblemActor;
  /** The synced streams that are in trouble for it. */
  streams: string[];
  /** The calls that failed for it, as the entry names them, or by their method for a raw one: those of your app, and for a rate limit the sync worker's too. */
  operations: string[];
  /** The provider's own code for it, where it gave one. */
  detail: string | null;
  since: string; lastSeenAt: string; closedAt: string | null;
};
export type ProblemEvent = { type: 'problem.opened' | 'problem.closed' } & Pick<Problem, 'connectionId' | 'tenantId' | 'ownerId' | 'provider' | 'cause' | 'actor' | 'streams' | 'operations'>;

const ACTORS: Record<ProblemCause, ProblemActor> = { reconnect_needed: 'customer', access_denied: 'customer', provider_unavailable: 'provider', rate_limited: 'provider',
  provider_error: 'app', destination_failed: 'app', deletions_held: 'app', stream_unknown: 'app', id_missing: 'app', internal_error: 'app' };

// An outage or a limit is a problem once so many calls in a row have met it, and is over with the first that works, whichever it is.
// A refusal of access is one at once: the next call will be refused too, and another that works says nothing of it.
const IN_A_ROW = 5, PASSING: readonly ProblemCause[] = ['provider_unavailable', 'rate_limited'];
const IS_PASSING = `cause in (${PASSING.map(cause => `'${cause}'`).join()})`;
// How long a process goes by what it last read of the open problems. A call that works may end one that another process has found.
const KNOWN_MS = 30_000, MAX_DETAILS = 1000;

type Row = { connection_id: string; tenant_id: string; owner_id: string; provider: string; cause: ProblemCause; streams: string[]; operations: string[]; detail: string | null;
  opened_at: Time | null; last_seen_at: Time; closed_at: Time | null };
type Known = Pick<Row, 'cause' | 'operations'>;
type Scope = { connectionId?: string | undefined; tenantId?: string | undefined; ownerId?: string | undefined };

const problemOf = (row: Row): Problem => ({ connectionId: row.connection_id, tenantId: row.tenant_id, ownerId: row.owner_id, provider: row.provider, cause: row.cause, actor: ACTORS[row.cause],
  streams: row.streams, operations: row.operations, detail: row.detail, since: iso(row.opened_at ?? row.last_seen_at), lastSeenAt: iso(row.last_seen_at), closedAt: row.closed_at && iso(row.closed_at) });

const causeOf = ({ errorCode, status }: ConnectionCall): ProblemCause | null => (errorCode === 'rejected' && status === 403 ? 'access_denied'
  : errorCode === 'rate_limited' ? 'rate_limited' : errorCode === 'unavailable' ? 'provider_unavailable' : null);

const IN_SCOPE = (of: string) => `($1::text is null or ${of}connection_id = $1) and ($2::text is null or ${of}tenant_id = $2) and ($3::text is null or ${of}owner_id = $3)`;

/**
 * What is broken right now: one problem for each cause and connection, with who has to act, closed by itself once it is over. It is kept in `integrations.problems`.
 * Give `onEvent` to `integrations()` and to `syncWorker()`, and `onCall` to `integrations()`.
 */
export function problemList(config: { query: Query;
  /** Told once when a problem opens and once when it is over. */
  onEvent?: (event: ProblemEvent) => void | Promise<void>;
  /** Told of a database error that kept a problem from being written. */
  onError: (error: unknown) => void;
  /** Your connections are in a store of your own, and not in `integrations.connections`, where one that is missing counts as removed. */
  connectionsElsewhere?: boolean }) {
  const { query, onEvent, onError, connectionsElsewhere = false } = config;
  const gone = (of: string) => (connectionsElsewhere ? 'false' : `not exists (select from integrations.connections c where c.id = ${of}.connection_id)`);
  const ask = async (text: string, params: Parameters<Query>[1]) => await query(text, params) as readonly Row[];
  // Rows that have just opened or just closed.
  const tell = (rows: readonly Row[]) => {
    for (const row of rows) {
      const { connectionId, tenantId, ownerId, provider, cause, actor, streams, operations, closedAt } = problemOf(row);
      observe(() => onEvent?.({ type: closedAt === null ? 'problem.opened' : 'problem.closed', connectionId, tenantId, ownerId, provider, cause, actor, streams, operations }));
    }
  };

  // The problems by connection that are open or counted, so that a call costs a query only where it may change one.
  let known = new Map<string, readonly Known[]>(), readAt = -Infinity, reading: Promise<void> | undefined;
  // The connections something was learnt of while they were read, which what was read may not have yet.
  const learnt = new Set<string>();
  const knownFor = async (connectionId: string): Promise<readonly Known[]> => {
    if (performance.now() - readAt > KNOWN_MS) {
      await (reading ??= (async () => {
        learnt.clear();
        const rows = await ask('select connection_id, cause, operations from integrations.problems where closed_at is null', []), read = new Map<string, readonly Known[]>();
        for (const row of rows) read.set(row.connection_id, [...read.get(row.connection_id) ?? [], row]);
        for (const id of learnt) { const newer = known.get(id); if (newer) read.set(id, newer); else read.delete(id); }
        known = read;
        readAt = performance.now();
      })().finally(() => { reading = undefined; }));
    }
    return known.get(connectionId) ?? [];
  };
  const learn = (connectionId: string, change: (before: readonly Known[]) => readonly Known[]) => {
    const now = change(known.get(connectionId) ?? []);
    learnt.add(connectionId);
    if (now.length > 0) known.set(connectionId, now); else known.delete(connectionId);
  };
  // What the provider last said to a failing sync, until it is written with the stream's trouble. The oldest goes first: a stream can be switched off before it is.
  const details = new Map<string, Partial<Record<ProblemCause, string>>>();
  const noteDetail = (connectionId: string, cause: ProblemCause, detail: string) => {
    details.set(connectionId, { ...details.get(connectionId), [cause]: detail });
    const [oldest] = details.keys();
    if (details.size > MAX_DETAILS && oldest !== undefined) details.delete(oldest);
  };

  // One connection's reports are written in the order they came, or a call that works could be written before the failure it ends.
  const lines = new Map<string, Promise<void>>();
  const inLine = (connectionId: string, work: () => Promise<void>): Promise<void> => {
    const next = (lines.get(connectionId) ?? Promise.resolve()).then(work).catch(onError).finally(() => { if (lines.get(connectionId) === next) lines.delete(connectionId); });
    lines.set(connectionId, next);
    return next;
  };

  // What the connections and the streams are in now, which no lost event can make wrong. A row opens at the statement's own time, which is how this tells that it did.
  // One that is as it was is written once a minute, for when it was last seen. A problem goes when its connection does,
  // also where the connection's streams are still there: the worker erases those at their next turn.
  const refresh = async ({ connectionId, tenantId, ownerId }: Scope): Promise<void> => {
    const rows = await ask(`with trouble as (
        select id as connection_id, tenant_id, owner_id, provider, 'reconnect_needed' as cause, null as stream from integrations.connections where status = 'needs_reauth'
        union all select connection_id, tenant_id, owner_id, provider, case when state = 'held' then 'deletions_held' else coalesce(reason, 'provider_error') end, stream
          from integrations.syncs s where state in ('failing', 'blocked', 'held') and not ${gone('s')}),
      found as (select connection_id, min(tenant_id) as tenant_id, min(owner_id) as owner_id, min(provider) as provider, cause, $4::text::jsonb ->> cause as detail,
          coalesce(jsonb_agg(stream order by stream) filter (where stream is not null), '[]') as streams
        from trouble where ${IN_SCOPE('')} group by connection_id, cause),
      opened as (insert into integrations.problems as p (connection_id, tenant_id, owner_id, provider, cause, streams, detail, opened_at)
        select connection_id, tenant_id, owner_id, provider, cause, streams, detail, now() from found
        on conflict (connection_id, cause) where closed_at is null do update set streams = excluded.streams, detail = coalesce(excluded.detail, p.detail),
          opened_at = coalesce(p.opened_at, excluded.opened_at), last_seen_at = now()
        where p.opened_at is null or p.streams <> excluded.streams or p.detail is distinct from coalesce(excluded.detail, p.detail) or p.last_seen_at < now() - interval '1 minute' returning p.*),
      closed as (update integrations.problems p set streams = '[]', closed_at = case when p.operations = '[]' or ${gone('p')} then now() end
        where p.closed_at is null and ${IN_SCOPE('p.')} and (p.cause = 'reconnect_needed' or p.streams <> '[]' or ${gone('p')})
          and not exists (select from found f where f.connection_id = p.connection_id and f.cause = p.cause) returning p.*)
      select * from opened where opened_at = now() union all select * from closed where closed_at is not null and opened_at is not null`,
    [connectionId ?? null, tenantId ?? null, ownerId ?? null, JSON.stringify(connectionId === undefined ? {} : details.get(connectionId) ?? {})]);
    for (const row of rows) learn(row.connection_id, before => [...before.filter(({ cause }) => cause !== row.cause), ...row.closed_at === null ? [row] : []]);
    if (connectionId !== undefined) details.delete(connectionId);
    tell(rows);
  };

  const failed = async ({ tenantId, ownerId, provider, detail }: ConnectionCall, connectionId: string, cause: ProblemCause, operation: string): Promise<void> => {
    // Once it is open and has the call, it is written once a minute: during an outage each call would else write the same row again. The database is asked each time,
    // as another process may have closed it.
    const rows = await query(`insert into integrations.problems as p (connection_id, tenant_id, owner_id, provider, cause, operations, times, detail, opened_at)
      values ($1, $2, $3, $4, $5, jsonb_build_array($6::text), 1, $7, case when $8::integer <= 1 then now() end)
      on conflict (connection_id, cause) where closed_at is null do update set times = p.times + 1, detail = coalesce(excluded.detail, p.detail), last_seen_at = now(),
        operations = case when p.operations @> excluded.operations then p.operations else p.operations || excluded.operations end,
        opened_at = coalesce(p.opened_at, case when p.times + 1 >= $8::integer then now() end)
      where p.opened_at is null or not p.operations @> excluded.operations or p.last_seen_at < now() - interval '1 minute'
      returning *, opened_at = now() as opened`, [connectionId, tenantId, ownerId, provider, cause, operation, detail, PASSING.includes(cause) ? IN_A_ROW : 1]) as readonly (Row & { opened: boolean | null })[];
    learn(connectionId, before => [...before.filter(each => each.cause !== cause), rows[0] ?? { cause, operations: [...new Set([...before.find(each => each.cause === cause)?.operations ?? [], operation])] }]);
    tell(rows.filter(row => row.opened));
  };

  const worked = async (connectionId: string, operation: string): Promise<void> => {
    const left = `case when ${IS_PASSING} then '[]' else operations - $2::text end`;
    // One that is only counted is closed in the same statement: read apart, one that another process opens meanwhile would be missed both as counted and as open.
    const rows = await ask(`update integrations.problems set operations = ${left}, times = 0, closed_at = case when streams = '[]' and ${left} = '[]' then now() end
      where connection_id = $1 and closed_at is null and operations <> '[]' and (${IS_PASSING} or operations @> to_jsonb($2::text))
      returning *`, [connectionId, operation]);
    learn(connectionId, before => [...before.filter(({ cause }) => !rows.some(row => row.cause === cause)), ...rows.filter(row => row.closed_at === null)]);
    const ended = rows.filter(row => row.closed_at !== null), opened = ended.filter(row => row.opened_at !== null);
    tell(opened);
    if (opened.length < ended.length) await query('delete from integrations.problems where connection_id = $1 and closed_at is not null and opened_at is null', [connectionId]);
  };

  const close = async (connectionId: string, where: string, params: string[] = [], ends = 'true'): Promise<number> => {
    const rows = await ask(`update integrations.problems set operations = '[]', closed_at = case when ${ends} then now() end where connection_id = $1 and closed_at is null and ${where} returning *`, [connectionId, ...params]);
    learn(connectionId, before => [...before.filter(({ cause }) => !rows.some(row => row.cause === cause)), ...rows.filter(row => row.closed_at === null)]);
    tell(rows.filter(row => row.closed_at !== null && row.opened_at !== null));
    return rows.length;
  };

  const read = async (scope: Scope, closedAfter: Date | undefined): Promise<Problem[]> => {
    await refresh(scope);
    return (await ask(`select * from integrations.problems where opened_at is not null and (closed_at is null or closed_at > $4::text::timestamptz) and ${IN_SCOPE('')} order by opened_at, id`,
      [scope.connectionId ?? null, scope.tenantId ?? null, scope.ownerId ?? null, closedAfter?.toISOString() ?? null])).map(problemOf);
  };
  // Left out by mistake, an id must not read as everyone's.
  const given = (id: unknown, code: string) => { if (typeof id !== 'string' || id === '') throw new TypeError(code); };

  return {
    /** For `onEvent` of `integrations()` and of `syncWorker()`: looks again at a connection whose state has changed. */
    onEvent: async (event: IntegrationEvent | SyncEvent): Promise<void> => {
      if (!('connectionId' in event)) return;
      const { connectionId } = event;
      switch (event.type) {
        // Where nothing in the database says that the connection is gone, its streams stay in trouble until the worker has erased them.
        case 'connection.disconnected': await inLine(connectionId, async () => { await refresh({ connectionId }); await close(connectionId, 'true', [], "streams = '[]'"); }); return;
        // A new sign-in may have the access the last one lacked: the next call will tell, and a stream's next turn.
        case 'connection.connected': if (event.reconnected) await inLine(connectionId, async () => { await refresh({ connectionId }); await close(connectionId, "cause = 'access_denied'", [], "streams = '[]'"); }); return;
        case 'connection.needs_reauth': case 'sync.failing': case 'sync.blocked': case 'sync.recovered': case 'sync.deletions_held':
          await inLine(connectionId, () => refresh({ connectionId })); return;
        // What ends a held deletion is the pass that deletes, or one that finds the records again, and no event of its own says so.
        case 'sync.pass_completed': await inLine(connectionId, async () => { if (event.deleted > 0 || (await knownFor(connectionId)).some(({ cause }) => cause === 'deletions_held')) await refresh({ connectionId }); }); return;
        default:
      }
    },
    /** For `onCall` of `integrations()`: opens a problem for calls of your app that are refused or go unanswered, and ends it with one that works. */
    onCall: async (call: ConnectionCall): Promise<void> => {
      const { connectionId, operation: named, method, errorCode, detail, purpose } = call, cause = causeOf(call), operation = named ?? method;
      if (connectionId === null || purpose === 'sign_in' || (cause === null && errorCode !== null)) return;
      await inLine(connectionId, async () => {
        // A stream's trouble is read from the stream, which also knows when it is over or was switched off. Only a limit it just waits out, and is in no trouble for.
        if (cause !== null && purpose === 'sync' && cause !== 'rate_limited') { if (detail !== null) noteDetail(connectionId, cause, detail); return; }
        if (cause !== null) { await failed(call, connectionId, cause, operation); return; }
        details.delete(connectionId);
        if ((await knownFor(connectionId)).some(each => (PASSING.includes(each.cause) ? each.operations.length > 0 : each.operations.includes(operation)))) await worked(connectionId, operation);
      });
    },
    /** The open problems of one owner's connections, the oldest first, as they are at this moment. With `closedAfter`, also those that were over since then. */
    list: async ({ tenantId, ownerId }: Owner, { connectionId, closedAfter }: { connectionId?: string; closedAfter?: Date } = {}): Promise<Problem[]> => {
      given(tenantId, 'owner_invalid');
      given(ownerId, 'owner_invalid');
      return read({ tenantId, ownerId, connectionId }, closedAfter);
    },
    /** As `list`, for every customer, or for everyone in one. It is for your own team: whoever asks is shown all of it. */
    listAll: async (options: { tenantId?: string; connectionId?: string; closedAfter?: Date } = {}): Promise<Problem[]> => {
      if ('tenantId' in options) given(options.tenantId, 'tenant_invalid');
      return read({ tenantId: options.tenantId, connectionId: options.connectionId }, options.closedAfter);
    },
    /** Takes a problem off the list that nothing else will end, such as that of a call your app no longer makes. One that is still there opens again. */
    close: async (connectionId: string, { tenantId, ownerId }: Owner, cause: ProblemCause): Promise<boolean> => await close(connectionId, 'tenant_id = $2 and owner_id = $3 and cause = $4', [tenantId, ownerId, cause]) > 0,
  };
}
