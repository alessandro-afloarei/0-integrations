import { randomUUID } from 'node:crypto';
import type { WithLock } from './credentials.js';
import type { Integrations, Owner } from './handler.js';
import type { Checkpoint } from './paging.js';
import type { Query } from './postgres.js';
import { recordHash, recordId, storedPayload } from './sync-records.js';
import type { Source } from './sync-source.js';
import { syncStore, type SyncReason, type SyncRow, type SyncStatus } from './sync-store.js';
import type { ConnectionStore } from './vault.js';

export type { Checkpoint, SyncStatus };
export { catalogueSource, type Source, type Stream, type StreamInput, type StreamPage } from './sync-source.js';

const MARGIN_SECONDS = 240, MAX_LEASE_SECONDS = 2_147_483_647;
type Walking = { walk: (...call: never) => unknown };
type MethodAt<T, K> = K extends `${infer H}.${infer R}` ? H extends keyof T ? MethodAt<T[H], R> : never : K extends keyof T ? T[K] : never;
type Method<C extends Walking, K> = string extends Parameters<C['walk']>[0] ? (args?: Readonly<Record<string, unknown>>) => AsyncGenerator : MethodAt<C, K>;
type Page<M> = { records: (M extends (...call: never) => AsyncGenerator<infer R, unknown> ? R : unknown)[]; raw: unknown[]; skipped: (string | null)[]; next: Checkpoint | null; done: boolean };
type Operation<C extends Walking, K> = K extends unknown ? { operation: K; onPage: (page: Page<Method<C, K>>) => Promise<unknown> }
  & (Method<C, K> extends (...call: infer A extends unknown[]) => unknown ? [] extends A ? { args?: A[0] } : { args: A[0] } : never) : never;
type Read = { client: { walk: (id: string, args: unknown, options: { from: Checkpoint | null }) => AsyncIterable<Page<unknown>> };
  operation: string; args?: unknown; from: Checkpoint | null; lock: WithLock; key: string; until: number; onPage: (page: Page<unknown>) => Promise<unknown> };

export async function sync<C extends Walking, K extends Parameters<C['walk']>[0] & string>(input: {
  client: C; from: Checkpoint | null; lock: WithLock; key: string; until: number;
} & Operation<C, K>): Promise<{ next: Checkpoint | null; done: boolean } | 'busy'> {
  const { client, operation, args, from, lock, key, until, onPage } = input as unknown as Read;
  const left = until - Date.now(), start = performance.now(), past = () => performance.now() - start >= left;
  const lease = Math.max(1, Math.ceil(left / 1000) + MARGIN_SECONDS);
  if (!Number.isFinite(until) || lease > MAX_LEASE_SECONDS) throw new TypeError('until_invalid');
  return lock(key, lease, async () => {
    let next = from;
    if (past()) return { next, done: false };
    for await (const page of client.walk(operation, args, { from })) {
      await onPage(page);
      next = page.next;
      if (page.done) break;
      if (past()) return { next, done: false };
    }
    return { next, done: true };
  });
}

export type SyncChange = { connectionId: string; tenantId: string; ownerId: string; provider: string; stream: string;
  records: { id: string; raw: unknown; kind: 'new' | 'changed' }[]; deleted: string[] };
export type SyncEvent = { connectionId: string; tenantId: string; provider: string; stream: string } & (
  | { type: 'sync.pass_completed'; pass: 'full' | 'changes'; changed: number; deleted: number }
  | { type: 'sync.failing' | 'sync.blocked'; reason: SyncReason }
  | { type: 'sync.recovered' }
  | { type: 'sync.deletions_held'; count: number });

const CHANGES_SECONDS = 300, FULL_SECONDS = 3600, FULL_EVERY_SECONDS = 86_400, MIN_EVERY_SECONDS = 60;
const TURN_MS = 60_000, CLAIM_MS = 300_000, LOOKBACK_MS = 300_000;
const notBuilt = () => Promise.reject(new Error('not_built'));

const streamOf = (source: Source | undefined, stream: string) => (source && Object.hasOwn(source.streams, stream) ? source.streams[stream] : undefined);
/** @internal */
export const passOf = ({ bookmark, lastFullAt, fullEverySeconds }: Pick<SyncRow, 'bookmark' | 'lastFullAt' | 'fullEverySeconds'>, changes: boolean, now: number) =>
  (changes && bookmark !== null && lastFullAt !== null && now - Date.parse(lastFullAt) < fullEverySeconds * 1000 ? 'changes' : 'full');

export function syncWorker(config: {
  app: Pick<Integrations, 'open'>; store: ConnectionStore; query: Query; sources: readonly Source[];
  keep?: boolean; onChanges?: (change: SyncChange) => Promise<void>; onEvent?: (event: SyncEvent) => void | Promise<void>;
  concurrency?: number; turnMs?: number; claimMs?: number; pollMs?: number; lookbackMs?: number; holdShare?: number;
}) {
  const { app, store: { connections }, query, sources, keep, onChanges, onEvent, turnMs = TURN_MS, claimMs = CLAIM_MS, lookbackMs = LOOKBACK_MS } = config;
  if (keep === false && !onChanges) throw new TypeError('on_changes_required');
  const byProvider = new Map<string, Source>();
  for (const source of sources) {
    if (byProvider.has(source.entry.id)) throw new TypeError(`source_duplicate: ${source.entry.id}`);
    byProvider.set(source.entry.id, source);
  }
  const store = syncStore(query), worker = randomUUID();
  const { enable, disable, remove, syncNow, restart, confirm: confirmDeletions, status } = store;
  const emit = (event: SyncEvent) => {
    if (!onEvent) return;
    try { void Promise.resolve(onEvent(event)).catch(() => undefined); } catch { /* telemetry observer must not abort a sync */ }
  };

  // Every store call on the claim answers the row it leaves, whose revision the next one needs. A null means the claim is lost: nothing more is written.
  const turn = async (row: SyncRow, until: number): Promise<void> => {
    const { connectionId, stream: name, tenantId, ownerId, provider, args } = row;
    let claim = { ...row, worker };
    const complete = async () => {
      const pass = claim.pass === 'changes' ? 'changes' : 'full', changed = onEvent ? await store.changedCount(claim) : 0;
      if (await store.finishPass(claim, 0)) emit({ type: 'sync.pass_completed', connectionId, tenantId, provider, stream: name, pass, changed, deleted: 0 });
    };

    if (!await connections.get(connectionId)) return store.removeGone(claim);
    const source = byProvider.get(provider), stream = streamOf(source, name);
    if (!source || !stream) throw new TypeError(`stream_unknown: ${name}`);
    const { entry, minIntervalMs } = source;
    const client = await app.open(entry, connectionId, { tenantId, ownerId }, { ...minIntervalMs !== undefined && { minIntervalMs } });
    if (!client) return store.removeGone(claim);
    if (claim.pass === 'sweep') throw new Error('not_built');
    if (claim.pass === null) {
      const started = await store.startPass(claim, passOf(claim, stream.changes, Date.now()));
      if (!started) return;
      claim = { ...started, worker };
    }

    for await (const { raw, next, done } of stream.pages(client, { args, from: claim.bookmark, lookbackMs, signal: new AbortController().signal })) {
      const items = new Map<string, unknown>();
      let incomplete = false;
      for (const item of raw) {
        const id = recordId(item);
        if (id === null) incomplete = true;
        else items.set(id, item);
      }
      // Ids that are in another place than the entry says show here, before anything is stored. Later, one odd item must not stop the stream.
      if (incomplete && items.size === 0 && claim.pass === 'full' && claim.bookmark === null) throw new Error('id_missing');

      const stored = await store.hashes(connectionId, name, [...items.keys()]);
      const records: SyncChange['records'] = [], changed: { id: string; hash: string; payload: string | null }[] = [], seen: string[] = [];
      for (const [id, item] of items) {
        const known = stored.get(id), hash = recordHash(item);
        if (known?.hash === hash && !known.deleted) { seen.push(id); continue; }
        records.push({ id, raw: item, kind: known && !known.deleted ? 'changed' : 'new' });
        // Before onChanges, which may write on the record it is given.
        changed.push({ id, hash, payload: keep === false ? null : storedPayload(item) });
      }
      if (onChanges && records.length > 0) await onChanges({ connectionId, tenantId, ownerId, provider, stream: name, records, deleted: [] });

      const saved = await store.savePage(claim, { bookmark: next, incomplete, changed, seen }, claimMs);
      if (!saved) return;
      claim = { ...saved, worker };
      if (done) return complete();
      if (Date.now() >= until) { await store.yieldTurn(claim); return; }
    }
    throw new Error(`pages_ended_early: ${name}`);
  };

  return {
    async enable(connectionId: string, owner: Owner, { streams, args = {}, every, fullEvery = FULL_EVERY_SECONDS }: { streams?: readonly string[];
      args?: Readonly<Record<string, Readonly<Record<string, unknown>>>>; every?: number; fullEvery?: number } = {}): Promise<boolean> {
      const connection = await connections.get(connectionId);
      if (connection?.tenantId !== owner.tenantId || connection.ownerId !== owner.ownerId) return false;
      const { provider } = connection;
      const source = byProvider.get(provider);
      if (!source) return false;
      const rows = (streams ?? Object.keys(source.streams)).map(stream => {
        const declared = streamOf(source, stream);
        if (!declared) throw new TypeError(`stream_unknown: ${stream}`);
        const everySeconds = every ?? (declared.changes ? CHANGES_SECONDS : FULL_SECONDS);
        if (![everySeconds, fullEvery].every(Number.isSafeInteger) || everySeconds < MIN_EVERY_SECONDS || fullEvery < everySeconds) throw new TypeError('every_invalid');
        return { connectionId, stream, tenantId: owner.tenantId, ownerId: owner.ownerId, provider, args: args[stream] ?? {}, everySeconds, fullEverySeconds: fullEvery };
      });
      for (const row of rows) await enable(row);
      return true;
    },
    disable, remove, syncNow, restart, confirmDeletions, status,
    async tick({ until }: { until: number }): Promise<{ turns: number }> {
      if (!Number.isFinite(until)) throw new TypeError('until_invalid');
      let turns = 0;
      while (Date.now() < until) {
        const row = await store.claim(worker, claimMs);
        if (!row) break;
        await turn(row, Math.min(Date.now() + turnMs, until));
        turns++;
      }
      return { turns };
    },
    run: notBuilt as (signal: AbortSignal) => Promise<void>,
  };
}
