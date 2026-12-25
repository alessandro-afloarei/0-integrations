import type { WithLock } from './credentials.js';
import type { Integrations, Owner } from './handler.js';
import type { Checkpoint } from './paging.js';
import type { Query } from './postgres.js';
import type { Source } from './sync-source.js';
import { syncStore, type SyncReason, type SyncStatus } from './sync-store.js';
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
const notBuilt = () => Promise.reject(new Error('not_built'));

export function syncWorker(config: {
  app: Pick<Integrations, 'open'>; store: ConnectionStore; query: Query; sources: readonly Source[];
  keep?: boolean; onChanges?: (change: SyncChange) => Promise<void>; onEvent?: (event: SyncEvent) => void | Promise<void>;
  concurrency?: number; turnMs?: number; claimMs?: number; pollMs?: number; lookbackMs?: number; holdShare?: number;
}) {
  const { store: { connections }, query, sources, keep, onChanges } = config;
  if (keep === false && !onChanges) throw new TypeError('on_changes_required');
  const byProvider = new Map<string, Source>();
  for (const source of sources) {
    if (byProvider.has(source.entry.id)) throw new TypeError(`source_duplicate: ${source.entry.id}`);
    byProvider.set(source.entry.id, source);
  }
  const { enable, disable, remove, syncNow, restart, confirm: confirmDeletions, status } = syncStore(query);
  return {
    async enable(connectionId: string, owner: Owner, { streams, args = {}, every, fullEvery = FULL_EVERY_SECONDS }: { streams?: readonly string[];
      args?: Readonly<Record<string, Readonly<Record<string, unknown>>>>; every?: number; fullEvery?: number } = {}): Promise<boolean> {
      const connection = await connections.get(connectionId);
      if (connection?.tenantId !== owner.tenantId || connection.ownerId !== owner.ownerId) return false;
      const { provider } = connection;
      const source = byProvider.get(provider);
      if (!source) return false;
      const rows = (streams ?? Object.keys(source.streams)).map(stream => {
        const declared = Object.hasOwn(source.streams, stream) ? source.streams[stream] : undefined;
        if (!declared) throw new TypeError(`stream_unknown: ${stream}`);
        const everySeconds = every ?? (declared.changes ? CHANGES_SECONDS : FULL_SECONDS);
        if (![everySeconds, fullEvery].every(Number.isSafeInteger) || everySeconds < MIN_EVERY_SECONDS || fullEvery < everySeconds) throw new TypeError('every_invalid');
        return { connectionId, stream, tenantId: owner.tenantId, ownerId: owner.ownerId, provider, args: args[stream] ?? {}, everySeconds, fullEverySeconds: fullEvery };
      });
      for (const row of rows) await enable(row);
      return true;
    },
    disable, syncNow, restart, confirmDeletions, status,
    // To the store, no owner means any owner: one left out here throws instead.
    remove: (connectionId: string, { tenantId, ownerId }: Owner): Promise<void> => remove(connectionId, { tenantId, ownerId }),
    tick: notBuilt as (input: { until: number }) => Promise<{ turns: number }>,
    run: notBuilt as (signal: AbortSignal) => Promise<void>,
  };
}
