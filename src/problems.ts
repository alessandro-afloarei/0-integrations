import type { ConnectionCall, IntegrationEvent } from './handler.js';
import { observe } from './http.js';
import type { Query } from './postgres.js';
import type { SyncEvent, SyncReason } from './sync.js';

export type ProblemCause = SyncReason | 'deletions_held';
/** Who can end it: the customer whose account it is, you, or only the provider. */
export type ProblemActor = 'customer' | 'app' | 'provider';
export type Problem = {
  connectionId: string; tenantId: string; ownerId: string; provider: string;
  cause: ProblemCause; actor: ProblemActor;
  /** The synced streams that are in trouble for it. */
  streams: string[];
  /** The calls of your app that failed for it, as the entry names them, or by their method for a raw one. */
  operations: string[];
  /** The provider's own code for it, where a call was answered with one. */
  detail: string | null;
  since: string; lastSeenAt: string; closedAt: string | null;
};
export type ProblemEvent = { type: 'problem.opened' | 'problem.closed' } & Pick<Problem, 'connectionId' | 'tenantId' | 'ownerId' | 'provider' | 'cause' | 'actor' | 'streams' | 'operations'>;

const ACTORS: Record<ProblemCause, ProblemActor> = { reconnect_needed: 'customer', access_denied: 'customer', provider_unavailable: 'provider', rate_limited: 'provider',
  provider_error: 'app', destination_failed: 'app', deletions_held: 'app', stream_unknown: 'app', id_missing: 'app', internal_error: 'app' };

// An outage or a limit is a problem once so many calls in a row have met it. A refusal of access is one at once: the next call will be refused too.
const IN_A_ROW = 5;
// How long a process goes by what it last read of the open problems. A call that works may end one that another process has found.
const KNOWN_MS = 30_000;
const PASSING = "cause in ('provider_unavailable', 'rate_limited')";

type Time = Date | string;
type Row = { connection_id: string; tenant_id: string; owner_id: string; provider: string; cause: ProblemCause; streams: string[]; operations: string[]; detail: string | null;
  opened_at: Time; last_seen_at: Time; closed_at: Time | null };
type Known = { cause: ProblemCause; operations: readonly string[] };

const iso = (time: Time) => new Date(time).toISOString();
const problemOf = (row: Row): Problem => ({ connectionId: row.connection_id, tenantId: row.tenant_id, ownerId: row.owner_id, provider: row.provider, cause: row.cause, actor: ACTORS[row.cause],
  streams: row.streams, operations: row.operations, detail: row.detail, since: iso(row.opened_at), lastSeenAt: iso(row.last_seen_at), closedAt: row.closed_at && iso(row.closed_at) });

const causeOf = ({ errorCode, status }: ConnectionCall): ProblemCause | null => (errorCode === 'rejected' && status === 403 ? 'access_denied'
  : errorCode === 'rate_limited' ? 'rate_limited' : errorCode === 'unavailable' ? 'provider_unavailable' : null);

/**
 * What is broken right now: one problem for each cause and connection, with who has to act, closed by itself once it is over. It is kept in `integrations.problems`.
 * Give `onEvent` to `integrations()` and to `syncWorker()`, and `onCall` to `integrations()`.
 */
export function problemList(config: { query: Query;
  /** Told once when a problem opens and once when it is over. */
  onEvent?: (event: ProblemEvent) => void | Promise<void>;
  /** Told of a database error that kept a problem from being written. */
  onError: (error: unknown) => void }) {
  const { query, onEvent, onError } = config;
  const tell = (rows: readonly Record<string, unknown>[], type: ProblemEvent['type']) => {
    for (const row of rows) {
      const { connection_id: connectionId, tenant_id: tenantId, owner_id: ownerId, provider, cause, streams, operations } = row as Row;
      observe(() => onEvent?.({ type, connectionId, tenantId, ownerId, provider, cause, actor: ACTORS[cause], streams, operations }));
    }
  };

  // The open problems by connection, so that a call that works costs a query only where it may end one.
  let known = new Map<string, Known[]>(), readAt = -Infinity, reading: Promise<void> | undefined;
  const knownFor = async (connectionId: string): Promise<readonly Known[]> => {
    if (performance.now() - readAt > KNOWN_MS) {
      await (reading ??= (async () => {
        const rows = await query('select connection_id, cause, operations from integrations.problems where closed_at is null', []) as readonly Row[];
        known = new Map();
        for (const { connection_id: id, cause, operations } of rows) known.set(id, [...known.get(id) ?? [], { cause, operations }]);
        readAt = performance.now();
      })().finally(() => { reading = undefined; }));
    }
    return known.get(connectionId) ?? [];
  };
  const learn = (connectionId: string, cause: ProblemCause, operation: string) => {
    const others = (known.get(connectionId) ?? []), same = others.find(each => each.cause === cause);
    known.set(connectionId, [...others.filter(each => each !== same), { cause, operations: [...new Set([...same?.operations ?? [], operation])] }]);
  };

  // One connection's reports are written in the order they came, or a call that works could be written before the failure it ends.
  const lines = new Map<string, Promise<void>>();
  const inLine = (connectionId: string, work: () => Promise<void>): Promise<void> => {
    const next = (lines.get(connectionId) ?? Promise.resolve()).then(work).catch(onError).finally(() => { if (lines.get(connectionId) === next) lines.delete(connectionId); });
    lines.set(connectionId, next);
    return next;
  };

  // What the connections and the streams are in now, which no lost event can make wrong. The row is opened at the statement's own time, which is how it tells that it did.
  const refresh = async (connectionId?: string): Promise<void> => {
    const rows = await query(`with trouble as (
        select id as connection_id, tenant_id, owner_id, provider, 'reconnect_needed' as cause, true as sign_in, null as stream from integrations.connections where status = 'needs_reauth'
        union all select connection_id, tenant_id, owner_id, provider, case when state = 'held' then 'deletions_held' else coalesce(reason, 'provider_error') end, false, stream
          from integrations.syncs where state in ('failing', 'blocked', 'held')),
      found as (select connection_id, min(tenant_id) as tenant_id, min(owner_id) as owner_id, min(provider) as provider, cause, bool_or(sign_in) as sign_in,
          coalesce(jsonb_agg(stream order by stream) filter (where stream is not null), '[]') as streams
        from trouble where $1::text is null or connection_id = $1 group by connection_id, cause),
      opened as (insert into integrations.problems as p (connection_id, tenant_id, owner_id, provider, cause, sign_in, streams, opened_at)
        select connection_id, tenant_id, owner_id, provider, cause, sign_in, streams, now() from found
        on conflict (connection_id, cause) where closed_at is null do update set sign_in = excluded.sign_in, streams = excluded.streams,
          opened_at = coalesce(p.opened_at, excluded.opened_at), last_seen_at = now() returning p.*),
      closed as (update integrations.problems p set sign_in = false, streams = '[]', closed_at = case when p.operations = '[]' then now() end
        where p.closed_at is null and ($1::text is null or p.connection_id = $1) and (p.sign_in or p.streams <> '[]')
          and not exists (select from found f where f.connection_id = p.connection_id and f.cause = p.cause) returning p.*)
      select * from opened where opened_at = now() union all select * from closed where closed_at is not null`, [connectionId ?? null]);
    tell(rows.filter(row => row.closed_at === null), 'problem.opened');
    tell(rows.filter(row => row.closed_at !== null), 'problem.closed');
  };

  const failed = async ({ connectionId, tenantId, ownerId, provider, detail }: ConnectionCall, cause: ProblemCause, operation: string): Promise<void> => {
    tell(await query(`insert into integrations.problems as p (connection_id, tenant_id, owner_id, provider, cause, operations, times, detail, opened_at)
      values ($1, $2, $3, $4, $5, jsonb_build_array($6::text), 1, $7, case when $8::integer <= 1 then now() end)
      on conflict (connection_id, cause) where closed_at is null do update set times = p.times + 1, detail = coalesce(excluded.detail, p.detail), last_seen_at = now(),
        operations = case when p.operations @> excluded.operations then p.operations else p.operations || excluded.operations end,
        opened_at = coalesce(p.opened_at, case when p.times + 1 >= $8::integer then now() end)
      returning *, opened_at = now() as opened`, [connectionId, tenantId, ownerId, provider, cause, operation, detail, cause === 'access_denied' ? 1 : IN_A_ROW])
      .then(rows => rows.filter(row => row.opened === true)), 'problem.opened');
  };

  // A call that works shows that the provider answers, and that this one is allowed. It says nothing of whether others are.
  const worked = async (connectionId: string, operation: string): Promise<void> => {
    const left = `case when ${PASSING} then '[]' else operations - $2::text end`;
    tell(await query(`with counted as (delete from integrations.problems where connection_id = $1 and closed_at is null and opened_at is null and ${PASSING})
      update integrations.problems set operations = ${left}, times = 0, closed_at = case when not sign_in and streams = '[]' and ${left} = '[]' then now() end
      where connection_id = $1 and closed_at is null and opened_at is not null and operations <> '[]' and (${PASSING} or cause = 'access_denied' and operations @> to_jsonb($2::text))
      returning *`, [connectionId, operation]).then(rows => rows.filter(row => row.closed_at !== null)), 'problem.closed');
    known.set(connectionId, (known.get(connectionId) ?? []).flatMap(each => (['provider_unavailable', 'rate_limited'].includes(each.cause) ? [{ ...each, operations: [] }]
      : [{ ...each, operations: each.operations.filter(name => name !== operation) }])));
  };

  const closeAll = async (connectionId: string, where = 'true', params: string[] = []): Promise<number> => {
    const rows = await query(`update integrations.problems set closed_at = now() where connection_id = $1 and closed_at is null and ${where} returning *`, [connectionId, ...params]);
    tell(rows.filter(row => row.opened_at !== null), 'problem.closed');
    return rows.length;
  };

  return {
    /** For `onEvent` of `integrations()` and of `syncWorker()`: looks again at a connection whose state has changed. */
    onEvent: async (event: IntegrationEvent | SyncEvent): Promise<void> => {
      switch (event.type) {
        case 'connection.disconnected': await inLine(event.connectionId, async () => { await closeAll(event.connectionId); }); return;
        // A new sign-in may have the access the last one lacked: the next call will tell.
        case 'connection.connected': if (event.reconnected) await inLine(event.connectionId, async () => { await refresh(event.connectionId); await closeAll(event.connectionId, "cause = 'access_denied' and streams = '[]'"); }); return;
        case 'connection.needs_reauth': case 'sync.failing': case 'sync.blocked': case 'sync.recovered': case 'sync.deletions_held':
          await inLine(event.connectionId, () => refresh(event.connectionId)); return;
        // What ends a held deletion is the pass after it.
        case 'sync.pass_completed': await inLine(event.connectionId, async () => { if ((await knownFor(event.connectionId)).length > 0) await refresh(event.connectionId); }); return;
        default:
      }
    },
    /** For `onCall` of `integrations()`: opens a problem for calls that are refused or go unanswered, and ends it with one that works. */
    onCall: async (call: ConnectionCall): Promise<void> => {
      const { connectionId, operation: named, method, errorCode, purpose } = call, cause = causeOf(call), operation = named ?? method;
      if (connectionId === null || purpose !== 'call' || (cause === null && errorCode !== null)) return;
      await inLine(connectionId, async () => {
        if (cause !== null) { await failed(call, cause, operation); learn(connectionId, cause, operation); return; }
        const open = await knownFor(connectionId);
        if (open.some(each => (each.cause === 'access_denied' ? each.operations.includes(operation) : each.operations.length > 0))) await worked(connectionId, operation);
      });
    },
    /** The open problems, the oldest first, as the connections and streams are at this moment. With `closedAfter`, also those that were over since then. */
    list: async ({ connectionId, tenantId, ownerId, closedAfter }: { connectionId?: string; tenantId?: string; ownerId?: string; closedAfter?: Date } = {}): Promise<Problem[]> => {
      await refresh(connectionId);
      const rows = await query(`select * from integrations.problems where opened_at is not null and (closed_at is null or closed_at > $4::text::timestamptz)
        and ($1::text is null or connection_id = $1) and ($2::text is null or tenant_id = $2) and ($3::text is null or owner_id = $3) order by opened_at, id`,
      [connectionId ?? null, tenantId ?? null, ownerId ?? null, closedAfter?.toISOString() ?? null]);
      return rows.map(row => problemOf(row as Row));
    },
    /** Takes a problem off the list that nothing else will end, such as that of a call your app no longer makes. One that is still there opens again. */
    close: async (connectionId: string, cause: ProblemCause): Promise<boolean> => await closeAll(connectionId, 'cause = $2', [cause]) > 0,
  };
}
