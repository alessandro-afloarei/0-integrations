import type { ConnectionCall, IntegrationEvent } from './handler.js';
import type { Query } from './postgres.js';
import { requireId } from './rules.js';
import { iso, type Time } from './sync-store.js';

/** What the library writes itself. Your app adds actions of its own. */
export type AuditAction = 'connection.connected' | 'connection.reconnected' | 'connection.disconnected' | 'connection.deauthorized' | 'connection.needs_reauth' | 'data.read' | 'data.written' | 'data.deleted';
export type AuditEntry = {
  /** Higher for an entry that was written later. */
  id: string;
  /** When it happened. */
  at: string;
  tenantId: string;
  /** Whose connection it was. */
  ownerId: string | null;
  /** Who did it, as your app names them, or null where it did not say. */
  actor: string | null;
  purpose: 'call' | 'sync' | null;
  action: AuditAction | (string & {});
  provider: string | null; connectionId: string | null;
  /** The call as the entry names it, or the method of a raw one. */
  operation: string | null;
  /** How often, for reads of one kind, which are counted together for a minute. */
  times: number;
  /** The code it failed with, or null where it was done. */
  error: string | null;
};
type NewEntry = Pick<AuditEntry, 'tenantId' | 'action'> & Partial<Omit<AuditEntry, 'id'>>;
type Row = { id: string | number; at: Time; tenant_id: string; owner_id: string | null; actor: string | null; purpose: AuditEntry['purpose']; action: string; provider: string | null; connection_id: string | null;
  operation: string | null; times: number; error: string | null };
type Filter = { connectionId?: string; actor?: string;
  /** Only entries from this time on. */
  since?: Date;
  /** The `id` of the last entry you have: the next page. */
  before?: string;
  /** At most this many, 100 unless you say, and 1,000 at the most. */
  limit?: number };

const ACTIONS = { read: 'data.read', write: 'data.written', delete: 'data.deleted' } as const;
const HOLD_MS = 60_000, MAX_HELD = 1000, MAX_LIMIT = 1000;

/**
 * Who connected, read, changed or deleted what, kept in `integrations.audit`. Give `onEvent` and `onCall` to `integrations()`. It names people, connections and calls, and
 * never holds what was read or written.
 */
export function auditTrail(config: { query: Query;
  /** Told of entries of `onEvent` and `onCall` that could not be written, with the database's error, so that you can keep them elsewhere. */
  onError: (error: unknown, lost: readonly NewEntry[]) => void;
  /** How long reads are counted before they are written, a minute unless you say. With 0 each read is written at once. */
  holdMs?: number }) {
  const { query, onError, holdMs = HOLD_MS } = config;
  if (!Number.isSafeInteger(holdMs) || holdMs < 0 || holdMs > 3_600_000) throw new TypeError('hold_invalid');

  const write = async (entries: readonly NewEntry[]): Promise<void> => {
    if (entries.length === 0) return;
    await query(`insert into integrations.audit (at, tenant_id, owner_id, actor, purpose, action, provider, connection_id, operation, times, error)
      select coalesce(at, now()), "tenantId", "ownerId", actor, purpose, action, provider, "connectionId", operation, coalesce(times, 1), error from jsonb_to_recordset($1::text::jsonb) as entry
        (at timestamptz, "tenantId" text, "ownerId" text, actor text, purpose text, action text, provider text, "connectionId" text, operation text, times integer, error text)`, [JSON.stringify(entries)]);
  };
  // What is under way, for `flush` to wait for, whether it succeeds or not.
  const writing = new Set<Promise<unknown>>();
  const during = (work: Promise<void>): Promise<void> => {
    const ended = work.catch(() => undefined).finally(() => { writing.delete(ended); });
    writing.add(ended);
    return work;
  };
  const keep = (entries: readonly NewEntry[]) => during(write(entries).catch((error: unknown) => { onError(error, entries); }));

  const kept = ({ tenantId, ownerId, provider, connectionId }: { tenantId: string; ownerId: string; provider: string; connectionId: string }, action: AuditAction, actor: string | null) =>
    keep([{ at: new Date().toISOString(), tenantId, ownerId, provider, connectionId, actor, action }]);

  const held = new Map<string, NewEntry & { times: number }>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const flush = async (): Promise<void> => {
    clearTimeout(timer);
    timer = undefined;
    const entries = [...held.values()];
    held.clear();
    void keep(entries);
    // Also what a timer or a change began to write: a process that ends after this must not cut it off.
    await Promise.all(writing);
  };
  const count = async (entry: NewEntry): Promise<void> => {
    const key = JSON.stringify({ ...entry, at: undefined });
    held.set(key, { ...entry, times: (held.get(key)?.times ?? 0) + 1 });
    if (holdMs === 0 || held.size >= MAX_HELD) { await flush(); return; }
    // It keeps no process alive that is about to end: `flush` is for that.
    timer ??= setTimeout(() => { void flush(); }, holdMs).unref();
  };

  const read = async (tenantId: string | null, { connectionId, actor, since, before, limit = 100 }: Filter): Promise<AuditEntry[]> => {
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > MAX_LIMIT) throw new TypeError('limit_invalid');
    if (before !== undefined && !/^[1-9]\d{0,18}$/u.test(before)) throw new TypeError('before_invalid');
    const rows = await query(`select * from integrations.audit where ($1::text is null or tenant_id = $1) and ($2::text is null or connection_id = $2) and ($3::text is null or actor = $3)
      and ($4::text is null or at >= $4::text::timestamptz) and ($5::text is null or id < $5::text::bigint) order by id desc limit $6::integer`,
    [tenantId, connectionId ?? null, actor ?? null, since?.toISOString() ?? null, before ?? null, limit]) as readonly Row[];
    return rows.map(row => ({ id: String(row.id), at: iso(row.at), tenantId: row.tenant_id, ownerId: row.owner_id, actor: row.actor, purpose: row.purpose, action: row.action, provider: row.provider,
      connectionId: row.connection_id, operation: row.operation, times: row.times, error: row.error }));
  };

  return {
    /** For `onEvent` of `integrations()`: who made, renewed or removed a connection. */
    onEvent: async (event: IntegrationEvent): Promise<void> => {
      switch (event.type) {
        case 'connection.connected': await kept(event, event.reconnected ? 'connection.reconnected' : event.type, event.ownerId); return;
        case 'connection.disconnected': await kept(event, event.deauthorized ? 'connection.deauthorized' : event.type, event.actor); return;
        case 'connection.needs_reauth': await kept(event, event.type, null); return;
        default:
      }
    },
    /** For `onCall` of `integrations()`: who read, changed or deleted what. A change is written at once, and reads are counted for a minute. */
    onCall: async ({ purpose, connectionId, tenantId, ownerId, actor, provider, operation, method, kind, startedAt, errorCode, requests }: ConnectionCall): Promise<void> => {
      // What never left read and changed nothing.
      if (purpose === 'sign_in' || requests.length === 0) return;
      const entry = { at: new Date(startedAt).toISOString(), tenantId, ownerId, actor, purpose, action: ACTIONS[kind], provider, connectionId, operation: operation ?? method, error: errorCode };
      await (kind === 'read' ? count(entry) : keep([entry]));
    },
    /** Adds an act of your own app, such as who switched a sync on. It rejects when it could not be written. */
    add: (entry: NewEntry): Promise<void> => during(write([entry])),
    /** Writes the reads counted so far, and waits for what is being written. Call it before a process ends, and at the end of a serverless request. */
    flush,
    /** One tenant's entries, the newest first. */
    list: async (tenantId: string, filter: Filter = {}): Promise<AuditEntry[]> => { requireId(tenantId, 'tenant_invalid'); return read(tenantId, filter); },
    /** As `list`, for every tenant. It is for your own team: whoever asks is shown all of it. */
    listAll: (filter: Filter = {}): Promise<AuditEntry[]> => read(null, filter),
  };
}
