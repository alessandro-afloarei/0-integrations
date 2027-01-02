import { randomUUID } from 'node:crypto';
import type { Misread } from './client.js';
import type { WithLock } from './credentials.js';
import { ProviderHttpError } from './errors.js';
import type { Delivery, Integrations, Owner } from './handler.js';
import { observe, sleep } from './http.js';
import type { Checkpoint } from './paging.js';
import type { Query } from './postgres.js';
import { parseJson } from './rules.js';
import { withoutFields } from './sync-records.js';
import type { CustomStream, Known, MethodAt, Source } from './sync-source.js';
import { syncStore, type SyncReason, type SyncRow, type SyncStatus } from './sync-store.js';
import { outcomeOf, pageChanges, pageItems, passOf, TurnStopped } from './sync-turn.js';
import type { Connection, ConnectionStore } from './vault.js';
import { accountSecret, type WebhookSecret } from './webhooks.js';

export type { Checkpoint, SyncReason, SyncStatus };
export { catalogueSource, type CustomStream, type Followed, type Source, type Stream, type StreamInput, type StreamPage } from './sync-source.js';

const MARGIN_SECONDS = 240, MAX_LEASE_SECONDS = 2_147_483_647;
type Walking = { walk: (...call: never) => unknown };
type Method<C extends Walking, K> = string extends Parameters<C['walk']>[0] ? (args?: Readonly<Record<string, unknown>>) => AsyncGenerator : MethodAt<C, K>;
type Page<M> = { records: (M extends (...call: never) => AsyncGenerator<infer R, unknown> ? R : unknown)[]; raw: unknown[]; skipped: (string | null)[]; misread: Misread[]; next: Checkpoint | null; done: boolean };
type Operation<C extends Walking, K> = K extends unknown ? { operation: K; onPage: (page: Page<Method<C, K>>) => Promise<unknown> }
  & (Method<C, K> extends (...call: infer A extends unknown[]) => unknown ? [] extends A ? { args?: A[0] } : { args: A[0] } : never) : never;
type Read = { client: { walk: (id: string, args: unknown, options: { from: Checkpoint | null; lenient: boolean }) => AsyncIterable<Page<unknown>> };
  operation: string; args?: unknown; lenient?: boolean; from: Checkpoint | null; lock: WithLock; key: string; until: number; onPage: (page: Page<unknown>) => Promise<unknown> };

export async function sync<C extends Walking, K extends Parameters<C['walk']>[0] & string>(input: {
  client: C; from: Checkpoint | null; lock: WithLock; key: string; until: number;
  /** Keeps a record whose only trouble is in optional fields, without those fields. */
  lenient?: boolean;
} & Operation<C, K>): Promise<{ next: Checkpoint | null; done: boolean } | 'busy'> {
  const { client, operation, args, lenient = false, from, lock, key, until, onPage } = input as unknown as Read;
  const left = until - Date.now(), start = performance.now(), past = () => performance.now() - start >= left;
  const lease = Math.max(1, Math.ceil(left / 1000) + MARGIN_SECONDS);
  if (!Number.isFinite(until) || lease > MAX_LEASE_SECONDS) throw new TypeError('until_invalid');
  return lock(key, lease, async () => {
    let next = from;
    if (past()) return { next, done: false };
    for await (const page of client.walk(operation, args, { from, lenient })) {
      await onPage(page);
      next = page.next;
      if (page.done) break;
      if (past()) return { next, done: false };
    }
    return { next, done: true };
  });
}

export type SyncChange<Provider extends string = string, Name extends string = string> = { connectionId: string; tenantId: string; ownerId: string;
  provider: Provider; stream: Name; records: { id: string; raw: unknown; kind: 'new' | 'changed' }[]; deleted: string[] };
type NamesOf<S> = S extends { streams: infer T } ? keyof T & string | (S extends { custom: (object: string) => unknown } ? CustomStream : never) : never;
// What the worker hands over from its sources: each provider with the streams its own source has.
type ChangeOf<S> = S extends { entry: { id: infer P extends string }; streams: object } ? SyncChange<P, NamesOf<S>> : never;
export type SyncEvent = { connectionId: string; tenantId: string; ownerId: string; provider: string; stream: string } & (
  | { type: 'sync.pass_completed'; pass: 'full' | 'changes'; changed: number; deleted: number }
  | { type: 'sync.failing' | 'sync.blocked'; reason: SyncReason }
  | { type: 'sync.recovered' }
  | { type: 'sync.deletions_held'; count: number });

const CHANGES_SECONDS = 300, FULL_SECONDS = 3600, FULL_EVERY_SECONDS = 86_400, MIN_EVERY_SECONDS = 60;
const TURN_MS = 60_000, CLAIM_MS = 300_000, LOOKBACK_MS = 300_000, POLL_MS = 1000, CONCURRENCY = 4;
// A deletion of more records than this waits for a person when it is also more than `holdShare` of the live ones.
const HOLD_ABOVE = 20, HOLD_SHARE = 0.2, SWEEP_BATCH = 1000;

const streamOf = (source: Source | undefined, stream: string) => (source && Object.hasOwn(source.streams, stream) ? source.streams[stream]
  : stream.startsWith('custom:') ? source?.custom?.(stream.slice('custom:'.length)) : undefined);

const fieldsAt = ({ fieldAt }: Source, omit: readonly string[]) => omit.flatMap(path => fieldAt?.(path) ?? [path]);

// The generation of a confirmed hold is that of the changes passes after it too, so it does not tell the sweep on its own.
const isConfirmedSweep = ({ pass, generation, confirmedGeneration }: SyncRow) => pass === 'sweep' && confirmedGeneration === generation;

export function syncWorker<Sources extends readonly Source[]>(config: {
  app: Pick<Integrations, 'open'>; store: ConnectionStore; query: Query; sources: Sources;
  keep?: boolean; onChanges?: (change: ChangeOf<Sources[number]>) => Promise<void>; onEvent?: (event: SyncEvent) => void | Promise<void>;
  /**
   * Called with:
   * - an error recorded as `internal_error`
   * - one recorded as `provider_error` or `access_denied`, with the provider's status and detail
   * - a provider's refusal of the key or token, recorded as `reconnect_needed`, with its status and detail
   * - one that kept the engine from claiming a stream, from keeping or letting go of a claim, from recording a failure or from counting a pass
   * - what `onChanges` threw, as it was thrown
   *
   * `at` is absent where no stream was claimed yet. Events never carry record contents; this is the app's own error, and may.
   */
  onError?: (error: unknown, at?: { connectionId: string; stream: string }) => void;
  /** The handler's `baseUrl` and its `webhooks.secrets`: with them, a source that can has its provider send each synced account's webhooks to the handler. */
  webhooks?: { baseUrl: string; secrets: Readonly<Record<string, WebhookSecret>> };
  concurrency?: number; turnMs?: number; claimMs?: number; pollMs?: number; lookbackMs?: number; holdShare?: number;
}) {
  type Name = NamesOf<Sources[number]>;
  const { app, store: { connections }, query, sources, keep, onEvent, onError, webhooks, turnMs = TURN_MS, claimMs = CLAIM_MS, lookbackMs = LOOKBACK_MS, holdShare = HOLD_SHARE,
    pollMs = POLL_MS, concurrency = CONCURRENCY } = config;
  // A stream runs only when its provider's source has it, so what is handed over is one of the changes the sources can have.
  const onChanges = config.onChanges as ((change: SyncChange) => Promise<void>) | undefined;
  if (keep === false && !onChanges) throw new TypeError('on_changes_required');
  // With 0, run would wait for a turn that never comes, past its abort; with NaN it would claim every stream there is.
  if (!Number.isSafeInteger(concurrency) || concurrency < 1) throw new TypeError('concurrency_invalid');
  // A percentage such as 20 would let every deletion through.
  if (!(holdShare >= 0 && holdShare <= 1)) throw new TypeError('hold_share_invalid');
  // Without it, a webhook would be taken back while another connection to its account is still woken by it.
  if (webhooks && !connections.withAccount) throw new TypeError('store_account_lookup_missing');
  const byProvider = new Map<string, Source>();
  for (const source of sources) {
    if (byProvider.has(source.entry.id)) throw new TypeError(`source_duplicate: ${source.entry.id}`);
    byProvider.set(source.entry.id, source);
  }
  const store = syncStore(query);
  const { enable, disable, remove, syncNow, wake, restart, confirm: confirmDeletions, status } = store;
  const emit = (event: SyncEvent) => { observe(() => onEvent?.(event)); };
  // Where an account's webhooks go and what they sign in with: the first secret, where the handler takes several. The provider shows it to the account,
  // so where the entry says which account a delivery names, it is the one made for this account, which lets in no delivery of another.
  const hookOf = ({ id, webhook }: Source['entry'], account: string | undefined) => {
    const given = webhooks && Object.hasOwn(webhooks.secrets, id) ? webhooks.secrets[id] : undefined, secret = typeof given === 'string' ? given : given?.[0];
    return webhooks && secret !== undefined && account !== undefined ? { url: `${webhooks.baseUrl}/webhooks/${id}`, account,
      secret: webhook?.kind === 'basic' && webhook.account ? accountSecret(secret, account) : secret } : undefined;
  };

  // Takes an account's webhook back once no connection to the account is synced: another owner's connection to it is woken by the same webhook.
  // Not for a connection that waits for a person, of which the provider is asked nothing. `opened` is the connection's client, or null for another owner's.
  const unfollowUnused = async (source: Source, connection: Connection, opened: () => Promise<Parameters<NonNullable<Source['unfollow']>>[0] | null>) => {
    const hook = hookOf(source.entry, connection.account?.id);
    if (!source.unfollow || !hook || connection.status === 'needs_reauth') return;
    const { url, account } = hook;
    // Asked anew each time: a connection to the account may be made, or its streams started, at any moment.
    const used = async () => {
      const same = await connections.withAccount?.(connection.provider, account);
      return !same || store.syncing(same.map(({ id }) => id));
    };
    if (await used()) return;
    const client = await opened();
    if (!client) return;
    // Until what was done last fits what is synced. A connection that was enabled meanwhile may have found the webhook there just before it went, so it is
    // made again, which finds one that is there already. And one that was removed while it was being made found none to take back, so it is taken back again.
    do {
      await source.unfollow(client, { url, account });
      if (!await used()) return;
      await source.follow?.(client, hook);
    } while (!await used());
  };

  const claimNext = async () => {
    // Drawn for each claim: a stream that was removed and enabled again counts its revision from 0, so a turn from before could have the revision of a later one.
    // The time is from before the claim was asked for, so the claim lasts at least claimMs from it.
    const worker = randomUUID(), heldAt = performance.now(), row = await store.claim(worker, claimMs);
    return row && { row, worker, heldAt };
  };

  // Every store call on the claim answers the row it leaves, whose revision the next one needs. A null means the turn was evicted or lost its claim: nothing more is written.
  const turn = async ({ row, worker, heldAt }: { row: SyncRow; worker: string; heldAt: number }, until: number, stop?: AbortSignal): Promise<void> => {
    const { connectionId, stream: name, tenantId, ownerId, provider, args } = row;
    const at = { connectionId, tenantId, ownerId, provider, stream: name };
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

    const deliver = async (records: SyncChange['records'], deleted: string[]) => {
      // Not left to the timer: after the process stood still, this can come first.
      checkClaim();
      lost.signal.throwIfAborted();
      // What the app throws may look like an error of the provider, so it is marked as the app's here, and goes back to it through onError.
      try { await onChanges?.({ ...at, records, deleted }); } catch (cause) { throw new TurnStopped('destination_failed', { cause }); }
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
      letGo = false;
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
        await deliver([], [...ids]);
        const marked = await store.markDeleted(claim, ids);
        if (!marked) return;
        proceed(marked);
        // A short batch was the last one: no gone record is left after it.
        if (ids.length < SWEEP_BATCH) { await complete(0); return; }
        if (over()) { letGo = !await store.yieldTurn(claim); return; }
        after = last;
      }
    };

    try {
      const connection = await connections.get(connectionId);
      if (!connection) { await store.removeGone(claim); return; }
      const source = byProvider.get(provider), stream = streamOf(source, name), omit = source ? fieldsAt(source, claim.omit) : [];
      // What `enable` was stopped from erasing. A record the provider no longer has is read by no pass, so none would take the fields out of it.
      // Before the provider is needed, which a person may never connect again.
      if (claim.pass === null && claim.lastFullAt === null) await store.erase(claim, omit);
      if (connection.status === 'needs_reauth') throw new TurnStopped('reconnect_needed');
      if (!source || !stream) throw new TurnStopped('stream_unknown');
      const { entry, minIntervalMs } = source;
      const client = await app.open(entry, connectionId, { tenantId, ownerId }, { purpose: 'sync', ...minIntervalMs !== undefined && { minIntervalMs } });
      if (!client) { await store.removeGone(claim); return; }
      // Nothing is in flight yet, so there is nothing to finish.
      if (stop?.aborted) return;
      if (claim.pass === 'sweep') { await sweep(stream.stable); return; }
      if (claim.pass === null) {
        const pass = passOf(claim, stream.changes, Date.now()), hook = hookOf(entry, connection.account?.id);
        // Before every full pass, so each hour or each day: a provider drops a webhook that kept failing, and a person can delete one.
        // A failure leaves the stream to its schedule.
        const follows = pass === 'full' && source.follow !== undefined && hook !== undefined;
        if (follows) await source.follow?.(client, { ...hook, signal: lost.signal }).catch((error: unknown) => { if (!lost.signal.aborted) report(error); });
        const started = await store.startPass(claim, pass);
        if (!started) {
          // The stream was stopped meanwhile. If that was `remove`, it may have looked for the webhook before this turn made it.
          if (follows) await unfollowUnused(source, connection, () => Promise.resolve(client)).catch(report);
          return;
        }
        proceed(started);
      }

      for await (const { raw, next, done } of stream.pages(client, { args, from: claim.bookmark, lookbackMs, signal: lost.signal })) {
        const { items, incomplete } = pageItems(omit.length > 0 ? raw.map(item => withoutFields(item, omit)) : raw);
        // Ids that are in another place than the entry says show here, before anything is stored. Later, one odd item must not stop the stream.
        if (incomplete && items.size === 0 && claim.pass === 'full' && claim.bookmark === null) throw new TurnStopped('id_missing');

        const { records, changed, seen } = pageChanges(items, await store.hashes(connectionId, name, [...items.keys()]), keep !== false);
        if (onChanges && records.length > 0) {
          if (!await store.handOver(claim, changed.map(({ id }) => id), claimMs)) return;
          await deliver(records, []);
        }

        const saved = await store.savePage(claim, { bookmark: next, incomplete, changed, seen }, claimMs);
        if (!saved) return;
        proceed(saved);
        if (done) { await (claim.pass === 'changes' ? complete(0) : sweep(stream.stable)); return; }
        if (over()) { letGo = !await store.yieldTurn(claim); return; }
      }
      throw new Error(`pages_ended_early: ${name}`);
    } catch (error) {
      const outcome = outcomeOf(error, claim);
      // The abort of a lost claim ends a request as a failure would, and says nothing about the stream. What the app threw is still the app's.
      if (lost.signal.aborted && outcome.reason !== 'destination_failed') return;
      // A 401 may be about other than the key, such as an endpoint the account has turned off: only the provider's own status and detail tell.
      if (['internal_error', 'provider_error', 'access_denied', 'destination_failed'].includes(outcome.reason) || (error instanceof ProviderHttpError && outcome.reason === 'reconnect_needed')) {
        report(error instanceof TurnStopped ? error.cause : error);
      }
      try {
        const failed = await store.fail(claim, outcome);
        if (failed) proceed(failed);
        letGo = !failed;
      } catch (unwritten) {
        report(unwritten);
        // Where not even this can be written, the claim runs out and another turn goes on from the same bookmark. Let go now, the stream would run again at once.
        letGo = false;
      }
    } finally {
      // Also where the claim is left to run out, which it never would while this goes on.
      clearInterval(heartbeat);
      ended = true;
      // Every way out leads here, with onChanges returned. A finish, a yield or a recorded failure has let go already; an evicted turn still has the stream.
      if (letGo) await store.release(claim).catch(report);
    }
  };

  return {
    async enable<N extends string>(connectionId: string, owner: Owner, { streams, args, omit, every, fullEvery = FULL_EVERY_SECONDS }: { streams?: readonly Known<N, Name>[];
      args?: Readonly<Partial<Record<Name, Readonly<Record<string, unknown>>>>>;
      /** By stream, the fields to switch off, as `crmRecord` takes their paths: neither stored nor handed over. A stream left out keeps the ones it has. */
      omit?: Readonly<Partial<Record<Name, readonly string[]>>>; every?: number; fullEvery?: number } = {}): Promise<boolean> {
      const connection = await connections.get(connectionId);
      if (connection?.tenantId !== owner.tenantId || connection.ownerId !== owner.ownerId) return false;
      const { provider } = connection;
      const source = byProvider.get(provider);
      if (!source) return false;
      const names: readonly string[] = streams ?? Object.keys(source.streams), given: Readonly<Record<string, Readonly<Record<string, unknown>> | undefined>> = args ?? {};
      const off: Readonly<Record<string, readonly string[] | undefined>> = omit ?? {};
      // Left out in silence, a filter with a misspelt name, or for a stream not enabled here, would copy the records it was meant to keep out.
      for (const stream of [...Object.keys(given), ...Object.keys(off)]) if (!names.includes(stream)) throw new TypeError(`stream_unknown: ${stream}`);
      const rows = names.map(stream => {
        const declared = streamOf(source, stream);
        if (!declared) throw new TypeError(`stream_unknown: ${stream}`);
        const everySeconds = every ?? (declared.changes ? CHANGES_SECONDS : FULL_SECONDS);
        if (![everySeconds, fullEvery].every(Number.isSafeInteger) || everySeconds < MIN_EVERY_SECONDS || fullEvery < everySeconds) throw new TypeError('every_invalid');
        // Without its id a record cannot be stored.
        if (off[stream]?.some(path => path === '' || path === 'id') === true) throw new TypeError(`omit_invalid: ${stream}`);
        return { connectionId, stream, tenantId: owner.tenantId, ownerId: owner.ownerId, provider, args: given[stream] ?? {}, omit: off[stream] ? [...new Set(off[stream])].sort() : null, everySeconds, fullEverySeconds: fullEvery };
      });
      for (const row of rows) {
        // The first full pass erases them too before it begins, for a call that ends half way. After it there is nothing left to erase.
        const { omit: list } = row;
        if (!await enable(row) && list) await store.erase({ ...row, omit: list }, fieldsAt(source, list));
      }
      // One that was disconnected meanwhile, as by an erase that is over by now, takes its streams with it.
      if (await connections.get(connectionId)) return true;
      await remove(connectionId, owner);
      return false;
    },
    // This and `remove` take any name: a stream that is in no source any more is stopped with it.
    disable, status,
    syncNow: <N extends string>(connectionId: string, owner: Owner, streams?: readonly Known<N, Name>[]): Promise<number> => syncNow(connectionId, owner, streams),
    restart: <N extends string>(connectionId: string, owner: Owner, stream: Known<N, Name>): Promise<boolean> => restart(connectionId, owner, stream),
    confirmDeletions: <N extends string>(connectionId: string, owner: Owner, stream: Known<N, Name>, count: number): Promise<boolean> => confirmDeletions(connectionId, owner, stream, count),
    async remove(connectionId: string, owner: Owner, streams?: readonly string[]): Promise<void> {
      await remove(connectionId, owner, streams);
      if (!webhooks) return;
      // Once the streams are gone, so that nothing done after it changes what it found: a turn that makes the webhook later finds its stream stopped and takes
      // the webhook back itself, and a connection that is enabled again meanwhile keeps it. A failure is reported.
      await connections.get(connectionId).then(async connection => {
        const source = connection && byProvider.get(connection.provider);
        if (!source) return;
        const { entry, minIntervalMs } = source;
        await unfollowUnused(source, connection, () => app.open(entry, connectionId, owner, { purpose: 'sync', ...minIntervalMs !== undefined && { minIntervalMs } }));
      }).catch((error: unknown) => { observe(() => onError?.(error)); });
    },
    /**
     * For the handler's `onDelivery`: what a provider's webhook says has changed is read within seconds, for every connection to the account it names.
     * For a provider whose source has no `wakes`, only one that came to a connection's own address does anything.
     */
    onDelivery: async ({ entry, request, connection }: Pick<Delivery, 'entry' | 'request'> & Partial<Pick<Delivery, 'connection'>>): Promise<void> => {
      const source = byProvider.get(entry.id), wakes = source?.wakes;
      // One that came to a connection's own address is about that connection, whatever account it names: it was signed with a secret that customer may know.
      // Where the source cannot read it, every stream that can read only what changed is asked.
      if (source && connection) {
        const streams = wakes ? wakes(parseJson(new TextDecoder().decode(request.rawBody))).flatMap(each => each.streams) : Object.keys(source.streams).filter(name => source.streams[name]?.changes);
        if (streams.length > 0) await wake(connection.id, connection, [...new Set(streams)]);
        return;
      }
      if (!wakes) return;
      // Left out in silence, no delivery would ever wake a stream.
      if (!connections.withAccount) throw new TypeError(`store_account_lookup_missing: ${entry.id}`);
      for (const { account, streams } of wakes(parseJson(new TextDecoder().decode(request.rawBody)))) {
        for (const { id, tenantId, ownerId } of await connections.withAccount(entry.id, account)) await wake(id, { tenantId, ownerId }, streams);
      }
    },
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
