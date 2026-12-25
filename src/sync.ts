import { randomUUID } from 'node:crypto';
import { MAX_PACE_MS, type WithLock } from './credentials.js';
import { GrantRevoked, ProviderHttpError, RefreshBusy } from './errors.js';
import type { Integrations, Owner } from './handler.js';
import { sleep } from './http.js';
import type { Checkpoint } from './paging.js';
import type { Query } from './postgres.js';
import { recordHash, recordId, storedPayload } from './sync-records.js';
import type { Source } from './sync-source.js';
import { syncStore, type Outcome, type SyncReason, type SyncRow, type SyncStatus } from './sync-store.js';
import type { ConnectionStore } from './vault.js';

export type { Checkpoint, SyncReason, SyncStatus };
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
const TURN_MS = 60_000, CLAIM_MS = 300_000, LOOKBACK_MS = 300_000, POLL_MS = 1000, CONCURRENCY = 4;
const FIRST_WAIT_MS = 30_000, LONGEST_WAIT_MS = 3_600_000, RATE_LIMIT_MS = 60_000, REFRESH_MS = 5000, PERSON_MS = 900_000;
// A deletion of more records than this waits for a person when it is also more than `holdShare` of the live ones.
const HOLD_ABOVE = 20, HOLD_SHARE = 0.2, SWEEP_BATCH = 1000;

const streamOf = (source: Source | undefined, stream: string) => (source && Object.hasOwn(source.streams, stream) ? source.streams[stream] : undefined);
/** @internal */
export const passOf = ({ bookmark, lastFullAt, fullEverySeconds }: Pick<SyncRow, 'bookmark' | 'lastFullAt' | 'fullEverySeconds'>, changes: boolean, now: number) =>
  (changes && bookmark !== null && lastFullAt !== null && now - Date.parse(lastFullAt) < fullEverySeconds * 1000 ? 'changes' : 'full');

// The generation of a confirmed hold is that of the changes passes after it too, so it does not tell the sweep on its own.
const isConfirmedSweep = ({ pass, generation, confirmedGeneration }: SyncRow) => pass === 'sweep' && confirmedGeneration === generation;

/** @internal What ends a turn that is no error of the provider or of the client. */
export class TurnStopped extends Error {
  constructor(readonly reason: 'reconnect_needed' | 'stream_unknown' | 'id_missing' | 'destination_failed', options?: ErrorOptions) { super(reason, options); }
}

/** @internal */
export function outcomeOf(error: unknown, { attempts, restarts, pass, bookmark }: Pick<SyncRow, 'attempts' | 'restarts' | 'pass' | 'bookmark'>): Outcome {
  const growing = (times: number) => Math.min(LONGEST_WAIT_MS, FIRST_WAIT_MS * 2 ** times) * (0.5 + Math.random() / 2);
  const again = growing(attempts), startOver = { reason: 'provider_error', retryMs: growing(restarts), restart: true } as const;
  // Otherwise the next request is the first of a full pass already, and a restart would change nothing. A sweep has no request to refuse, and is not dropped.
  const canRestart = pass !== 'sweep' && (pass === 'changes' || bookmark !== null);
  if (error instanceof ProviderHttpError) {
    // A stated wait of 0 is none: the provider would be asked again at once, for as long as it says so. One of years is a time sent as a wait.
    if (error.code === 'rate_limited') return { reason: 'rate_limited', retryMs: Math.min(error.retryAfterMs || RATE_LIMIT_MS, MAX_PACE_MS), counted: false };
    if (error.code === 'unavailable') return { reason: 'provider_unavailable', retryMs: again, counted: true };
    // A 403 has this code too, and a new key may not change it. `open` flags no connection for a plain key, so the refusal is all that tells.
    if (error.code === 'rejected' && error.status === 401) return { state: 'blocked', reason: 'reconnect_needed', retryMs: PERSON_MS, counted: false };
    // The bookmark may be what the provider refuses, as an expired cursor is. One inside a loop of cursors never leads out of it, and the pages saved there reset the attempts.
    return canRestart && (attempts >= 2 || error.detail === 'cursor_repeated') ? { ...startOver, counted: true } : { reason: 'provider_error', retryMs: again, counted: true };
  }
  if (error instanceof RefreshBusy) return { reason: 'provider_unavailable', retryMs: REFRESH_MS, counted: false };
  if (error instanceof GrantRevoked) return { state: 'blocked', reason: 'reconnect_needed', retryMs: PERSON_MS, counted: false };
  if (error instanceof TypeError && error.message === 'from_invalid' && canRestart) return { ...startOver, counted: false };
  if (!(error instanceof TurnStopped)) return { reason: 'internal_error', retryMs: again, counted: true };
  const { reason } = error;
  if (reason === 'id_missing') return { state: 'failing', reason, retryMs: LONGEST_WAIT_MS, counted: true };
  if (reason === 'destination_failed') return { state: 'failing', reason, retryMs: again, counted: true };
  return { state: 'blocked', reason, retryMs: PERSON_MS, counted: false };
}

export function syncWorker(config: {
  app: Pick<Integrations, 'open'>; store: ConnectionStore; query: Query; sources: readonly Source[];
  keep?: boolean; onChanges?: (change: SyncChange) => Promise<void>; onEvent?: (event: SyncEvent) => void | Promise<void>;
  /** An error recorded as `internal_error`, one recorded as `provider_error`, with the provider's status and detail, one that kept the engine from
   * claiming a stream, from keeping or letting go of a claim, from recording a failure or from counting a pass, or what `onChanges` threw, as it was thrown.
   * `at` is absent where no stream was claimed yet. Events never carry record contents; this is the app's own error, and may. */
  onError?: (error: unknown, at?: { connectionId: string; stream: string }) => void;
  concurrency?: number; turnMs?: number; claimMs?: number; pollMs?: number; lookbackMs?: number; holdShare?: number;
}) {
  const { app, store: { connections }, query, sources, keep, onChanges, onEvent, onError, turnMs = TURN_MS, claimMs = CLAIM_MS, lookbackMs = LOOKBACK_MS, holdShare = HOLD_SHARE,
    pollMs = POLL_MS, concurrency = CONCURRENCY } = config;
  if (keep === false && !onChanges) throw new TypeError('on_changes_required');
  // With 0, run would wait for a turn that never comes, past its abort; with NaN it would claim every stream there is.
  if (!Number.isSafeInteger(concurrency) || concurrency < 1) throw new TypeError('concurrency_invalid');
  // A percentage such as 20 would let every deletion through.
  if (!(holdShare >= 0 && holdShare <= 1)) throw new TypeError('hold_share_invalid');
  const byProvider = new Map<string, Source>();
  for (const source of sources) {
    if (byProvider.has(source.entry.id)) throw new TypeError(`source_duplicate: ${source.entry.id}`);
    byProvider.set(source.entry.id, source);
  }
  const store = syncStore(query);
  const { enable, disable, remove, syncNow, restart, confirm: confirmDeletions, status } = store;
  const observe = (call: () => unknown) => {
    try { void Promise.resolve(call()).catch(() => undefined); } catch { /* telemetry observer must not abort a sync */ }
  };
  const emit = (event: SyncEvent) => { observe(() => onEvent?.(event)); };

  const claimNext = async () => {
    // Drawn for each claim: a stream that was removed and enabled again counts its revision from 0, so a turn from before could have the revision of a later one.
    // The time is from before the claim was asked for, so the claim lasts at least claimMs from it.
    const worker = randomUUID(), heldAt = performance.now(), row = await store.claim(worker, claimMs);
    return row && { row, worker, heldAt };
  };

  // Every store call on the claim answers the row it leaves, whose revision the next one needs. A null means the turn was evicted or lost its claim: nothing more is written.
  const turn = async ({ row, worker, heldAt }: { row: SyncRow; worker: string; heldAt: number }, until: number, stop?: AbortSignal): Promise<void> => {
    const { connectionId, stream: name, tenantId, ownerId, provider, args } = row;
    const at = { connectionId, tenantId, provider, stream: name };
    let claim = { ...row, worker }, letGo = true, ended = false;
    const report = (error: unknown) => { observe(() => onError?.(error, { connectionId, stream: name })); };
    const over = () => Date.now() >= until || stop?.aborted === true;

    // Aborted once the claim is gone: another turn may have the stream.
    const lost = new AbortController();
    const checkClaim = () => { if (performance.now() - heldAt >= claimMs) lost.abort(); };
    // By itself, and until the turn is over: a page, onChanges or a batch of a sweep can each take longer than the claim.
    const heartbeat = setInterval(() => {
      checkClaim();
      if (lost.signal.aborted) return;
      const askedAt = performance.now();
      // An error does not say whether the claim is still there, so the turn goes on for as long as the last one that was granted lasts.
      store.heartbeat(claim, claimMs).then(held => { if (held) heldAt = askedAt; else lost.abort(); },
        // Once run has resolved, the app may have closed its database.
        (error: unknown) => { if (!ended) report(error); });
    }, claimMs / 3);

    const deliver = async (change: SyncChange) => {
      // Not left to the timer: after the process stood still, this can come first.
      checkClaim();
      lost.signal.throwIfAborted();
      // What the app throws may look like an error of the provider, so it is marked as the app's here, and goes back to it through onError.
      try { await onChanges?.(change); } catch (cause) { throw new TurnStopped('destination_failed', { cause }); }
    };

    // Goes on with the row a store call left, and says so when that call brought the stream into trouble or out of it.
    const proceed = (left: SyncRow) => {
      const { state, reason } = left, before = claim.state;
      claim = { ...left, worker };
      if (state === before) return;
      if ((state === 'failing' || state === 'blocked') && reason) emit({ type: `sync.${state}`, ...at, reason });
      else if (before === 'failing' || before === 'blocked') emit({ type: 'sync.recovered', ...at });
    };
    const complete = async (held: number) => {
      const pass = claim.pass === 'changes' ? 'changes' : 'full', readNothing = isConfirmedSweep(claim);
      const finished = await store.finishPass(claim, held);
      if (!finished) return;
      proceed(finished);
      if (held > 0) emit({ type: 'sync.deletions_held', ...at, count: held });
      if (!onEvent) return;
      // Only now, and on its own: a stream whose bookmark is null would read its whole list again for a count that failed.
      const counts = await store.passCounts(claim).catch((uncounted: unknown) => { report(uncounted); return null; });
      // What changed before a confirmed sweep was counted with the pass that read it.
      if (counts) emit({ type: 'sync.pass_completed', ...at, pass, changed: readNothing ? 0 : counts.changed, deleted: counts.deleted });
    };

    // Marks the records that the last full pass did not find. A turn can end between any two of these statements: the next one begins here again,
    // and finds only what is not marked yet.
    const sweep = async (stable: boolean) => {
      // A record with no usable id may be any of those that seem to be missing.
      if (claim.incomplete) { await complete(0); return; }
      const swept = await store.toSweep(claim);
      if (!swept) return;
      proceed(swept);
      if (!stable) {
        const flagged = await store.flagMissing(claim);
        if (!flagged) return;
        proceed(flagged);
      }

      const { live, gone } = await store.sweepCounts(claim, stable);
      const allowed = isConfirmedSweep(claim) ? gone <= claim.heldDeletions : gone <= HOLD_ABOVE || gone <= live * holdShare;
      if (!allowed) { await complete(gone); return; }

      let after = '';
      for (;;) {
        const ids = await store.takeGone(claim, stable, after, SWEEP_BATCH, claimMs);
        if (!ids) return;
        const last = ids.at(-1);
        if (last === undefined) { await complete(0); return; }
        // A copy, because onChanges may empty the list it is given.
        await deliver({ ...at, ownerId, records: [], deleted: [...ids] });
        const marked = await store.markDeleted(claim, ids);
        if (!marked) return;
        proceed(marked);
        if (over()) { await store.yieldTurn(claim); return; }
        after = last;
      }
    };

    try {
      const connection = await connections.get(connectionId);
      if (!connection) { await store.removeGone(claim); return; }
      if (connection.status === 'needs_reauth') throw new TurnStopped('reconnect_needed');
      const source = byProvider.get(provider), stream = streamOf(source, name);
      if (!source || !stream) throw new TurnStopped('stream_unknown');
      const { entry, minIntervalMs } = source;
      const client = await app.open(entry, connectionId, { tenantId, ownerId }, { ...minIntervalMs !== undefined && { minIntervalMs } });
      if (!client) { await store.removeGone(claim); return; }
      // Nothing is in flight yet, so there is nothing to finish.
      if (stop?.aborted) return;
      if (claim.pass === 'sweep') { await sweep(stream.stable); return; }
      if (claim.pass === null) {
        const started = await store.startPass(claim, passOf(claim, stream.changes, Date.now()));
        if (!started) return;
        proceed(started);
      }

      for await (const { raw, next, done } of stream.pages(client, { args, from: claim.bookmark, lookbackMs, signal: lost.signal })) {
        const items = new Map<string, unknown>();
        let incomplete = false;
        for (const item of raw) {
          const id = recordId(item);
          if (id === null) incomplete = true;
          else items.set(id, item);
        }
        // Ids that are in another place than the entry says show here, before anything is stored. Later, one odd item must not stop the stream.
        if (incomplete && items.size === 0 && claim.pass === 'full' && claim.bookmark === null) throw new TurnStopped('id_missing');

        const stored = await store.hashes(connectionId, name, [...items.keys()]);
        const records: SyncChange['records'] = [], changed: { id: string; hash: string; payload: string | null }[] = [], seen: string[] = [];
        for (const [id, item] of items) {
          const known = stored.get(id), hash = recordHash(item);
          if (known?.hash === hash && !known.deleted) { seen.push(id); continue; }
          records.push({ id, raw: item, kind: known && !known.deleted ? 'changed' : 'new' });
          // Before onChanges, which may write on the record it is given.
          changed.push({ id, hash, payload: keep === false ? null : storedPayload(item) });
        }
        if (onChanges && records.length > 0) {
          if (!await store.handOver(claim, changed.map(({ id }) => id), claimMs)) return;
          await deliver({ ...at, ownerId, records, deleted: [] });
        }

        const saved = await store.savePage(claim, { bookmark: next, incomplete, changed, seen }, claimMs);
        if (!saved) return;
        proceed(saved);
        if (done) { await (claim.pass === 'changes' ? complete(0) : sweep(stream.stable)); return; }
        if (over()) { await store.yieldTurn(claim); return; }
      }
      throw new Error(`pages_ended_early: ${name}`);
    } catch (error) {
      const outcome = outcomeOf(error, claim);
      // The abort of a lost claim ends a request as a failure would, and says nothing about the stream. What the app threw is still the app's.
      if (lost.signal.aborted && outcome.reason !== 'destination_failed') return;
      if (['internal_error', 'provider_error', 'destination_failed'].includes(outcome.reason)) report(error instanceof TurnStopped ? error.cause : error);
      try {
        const failed = await store.fail(claim, outcome);
        if (failed) proceed(failed);
      } catch (unwritten) {
        report(unwritten);
        // Where not even this can be written, the claim runs out and another turn goes on from the same bookmark. Let go now, the stream would run again at once.
        letGo = false;
      }
    } finally {
      // Also where the claim is left to run out, which it never would while this goes on.
      clearInterval(heartbeat);
      ended = true;
      // Every way out leads here, with onChanges returned. An evicted turn still has the stream; after a finish, a yield or a failure this finds no row.
      if (letGo) await store.release(claim).catch(report);
    }
  };

  return {
    async enable(connectionId: string, owner: Owner, { streams, args = {}, every, fullEvery = FULL_EVERY_SECONDS }: { streams?: readonly string[];
      args?: Readonly<Record<string, Readonly<Record<string, unknown>>>>; every?: number; fullEvery?: number } = {}): Promise<boolean> {
      const connection = await connections.get(connectionId);
      if (connection?.tenantId !== owner.tenantId || connection.ownerId !== owner.ownerId) return false;
      const { provider } = connection;
      const source = byProvider.get(provider);
      if (!source) return false;
      // Left out in silence, a filter with a misspelt name would copy the records it was meant to keep out.
      for (const stream of Object.keys(args)) if (!streamOf(source, stream)) throw new TypeError(`stream_unknown: ${stream}`);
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
        const claimed = await claimNext();
        if (!claimed) break;
        await turn(claimed, Math.min(Date.now() + turnMs, until));
        turns++;
      }
      return { turns };
    },
    /** Runs due streams until the signal aborts, then lets each running turn save the page it is on, and resolves. */
    async run(signal: AbortSignal): Promise<void> {
      const running = new Set<Promise<void>>();
      while (!signal.aborted) {
        if (running.size >= concurrency) { await Promise.race(running); continue; }
        const claimed = await claimNext().catch((error: unknown) => { observe(() => onError?.(error)); return null; });
        if (!claimed) { await sleep(pollMs, signal); continue; }
        const going = turn(claimed, Date.now() + turnMs, signal).finally(() => { running.delete(going); });
        running.add(going);
      }
      await Promise.all(running);
    },
  };
}
