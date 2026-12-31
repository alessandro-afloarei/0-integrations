import type { Owner } from './handler.js';
import type { Checkpoint } from './paging.js';
import type { Query } from './postgres.js';
import { keysOf } from './sync-records.js';

type SyncState = 'idle' | 'syncing' | 'failing' | 'blocked' | 'held' | 'disabled';
export type SyncReason = 'rate_limited' | 'provider_unavailable' | 'provider_error' | 'reconnect_needed' | 'destination_failed' | 'id_missing' | 'stream_unknown' | 'internal_error';
type Pass = 'full' | 'changes' | 'sweep';
export type SyncRow = { connectionId: string; stream: string; tenantId: string; ownerId: string; provider: string; args: Record<string, unknown>; omit: string[];
  everySeconds: number; fullEverySeconds: number; pass: Pass | null; bookmark: Checkpoint | null;
  generation: number; revision: number; passStartedAt: string | null; lastFullAt: string | null; incomplete: boolean;
  state: SyncState; reason: SyncReason | null; attempts: number; restarts: number; heldDeletions: number; confirmedGeneration: number | null };
export type SyncStatus = { stream: string; state: SyncState; reason: SyncReason | null; pass: Pass | null;
  freshAsOf: string | null; nextRunAt: string; lastFullAt: string | null; live: number; deleted: number; heldDeletions: number;
  /** Since the last full pass started, an item had no usable id. When that pass read it, no deletion was looked for. */
  incomplete: boolean;
  /** The fields that are switched off, as `enable` was given them. */
  omit: string[] };
export type Claim = Pick<SyncRow, 'connectionId' | 'stream' | 'revision'> & { worker: string };
type Schedule = Pick<SyncRow, 'connectionId' | 'stream' | 'tenantId' | 'ownerId' | 'provider' | 'args' | 'everySeconds' | 'fullEverySeconds'> & { omit: readonly string[] | null };
export type ChangedRecord = { id: string; hash: string; payload: string | null };
type Page = { bookmark: Checkpoint | null; incomplete: boolean; changed: readonly ChangedRecord[]; seen: readonly string[] };
export type Outcome = { state?: SyncState; reason: SyncReason; retryMs: number; counted: boolean; restart?: true };

type Param = Parameters<Query>[1][number];
type Time = Date | string;
// A driver answers bigint as a string, and a time as a Date or a string. Before postgres-008.sql there is no `omit`, and nothing that is switched off.
type Row = { connection_id: string; stream: string; tenant_id: string; owner_id: string; provider: string; args: Record<string, unknown>; omit?: string[];
  every_seconds: number; full_every_seconds: number; next_run_at: Time; pass: Pass | null; bookmark: Checkpoint | null;
  generation: string; revision: string; pass_started_at: Time | null; incomplete: boolean; state: SyncState; reason: SyncReason | null; attempts: number; restarts: number;
  fresh_as_of: Time | null; last_full_at: Time | null; held_deletions: number; confirmed_generation: string | null };

const iso = (time: Time) => new Date(time).toISOString();
const rowOf = (row: Row): SyncRow => ({ connectionId: row.connection_id, stream: row.stream, tenantId: row.tenant_id, ownerId: row.owner_id,
  provider: row.provider, args: row.args, omit: row.omit ?? [], everySeconds: row.every_seconds, fullEverySeconds: row.full_every_seconds, pass: row.pass, bookmark: row.bookmark,
  generation: Number(row.generation), revision: Number(row.revision), passStartedAt: row.pass_started_at && iso(row.pass_started_at),
  lastFullAt: row.last_full_at && iso(row.last_full_at), incomplete: row.incomplete, state: row.state, reason: row.reason, attempts: row.attempts, restarts: row.restarts,
  heldDeletions: row.held_deletions, confirmedGeneration: row.confirmed_generation === null ? null : Number(row.confirmed_generation) });
const statusOf = (row: Row & { live: number; deleted: number }): SyncStatus => ({ stream: row.stream, state: row.state, reason: row.reason, pass: row.pass,
  freshAsOf: row.fresh_as_of && iso(row.fresh_as_of), nextRunAt: iso(row.next_run_at), lastFullAt: row.last_full_at && iso(row.last_full_at),
  live: row.live, deleted: row.deleted, heldDeletions: row.held_deletions, incomplete: row.incomplete, omit: row.omit ?? [] });

// A stream that has started over this often is stuck, and one that has failed this often in a row is failing.
const STUCK_RESTARTS = 2, FAILING_ATTEMPTS = 5, WAKE_SECONDS = 5;
const OWNED = 'connection_id = $1 and tenant_id = $2 and owner_id = $3';
const NAMED = '($4::text is null or stream in (select jsonb_array_elements_text($4::text::jsonb)))';
const FENCED = 'connection_id = $1 and stream = $2 and revision = $3::bigint and claimed_by = $4';
const RELEASED = 'claimed_by = null, claimed_until = null';
// By the claim's id alone: a turn that was evicted still holds the stream until its onChanges has returned.
const HOLDER = 'connection_id = $1 and stream = $2 and claimed_by = $3';
// The stream was asked to run after its pass began, so the pass may be past what changed.
const WOKEN = 'woken_at >= pass_started_at';
// Stops the turn that holds the stream, whose next fenced statement finds no row, and leaves it the claim: freed here, the stream would go to a second turn
// while the first one's onChanges still runs, and the app would keep whichever of the two it applied last. A disabled stream has no turn left to stop,
// and a remove that waits on its row would take a raised revision for a stream that came and went.
const EVICTED = "revision = revision + case when state = 'disabled' then 0 else 1 end";
const gone = (param: 3 | 5) => `r.deleted_at is null and r.generation < s.generation and ($${String(param)}::text::boolean or r.missing_since < s.generation)`;
const JOINED = 'r.connection_id = s.connection_id and r.stream = s.stream';
// A changes pass learns nothing about deletions, and an incomplete one nothing sure: both leave a held one held.
const UNSURE = "(pass = 'changes' or incomplete)";
// A changes pass has the generation of the full pass before it, so a confirmed generation alone does not tell the sweep.
const CONFIRMED_SWEEP = "(pass = 'sweep' and confirmed_generation = generation)";
// A pass that starts over saves its first pages again, so a saved page proves nothing about a stream that has started over twice: it stays failing
// until a changes pass finishes, a full pass finishes with no bookmark to read changes from, or a full pass starts from the bookmark of a finished one.
// Every restart is a provider refusing the pass, so that is the reason it goes back to once a page is saved or a pass ends.
// A failure in between shows under its own reason while it lasts: a record with no id must not hide behind it.
const STUCK = `restarts >= ${String(STUCK_RESTARTS)}`;
const STUCK_REASON = `case when ${STUCK} then 'provider_error' end`;
// A full pass that leaves a bookmark says nothing about the changes pass that may go on from it, and be refused each time. A confirmed sweep reads nothing at all.
const UNPROVEN = `(pass <> 'changes' and bookmark is not null or ${CONFIRMED_SWEEP})`;
// A failure that starts over drops the bookmark, so one that is still there means that the last pass finished and nothing was refused since.
const PROVEN = "($5 = 'full' and bookmark is not null)";
// Five failures in a row before this pass are a trouble of their own, which a saved page ends.
const UNSTUCK = `(${PROVEN} and state = 'failing' and ${STUCK} and attempts < ${String(FAILING_ATTEMPTS)})`;
// A delete that waits on a row takes the row's newest version, but only the records from before the wait. A claim or a saved page raises the
// revision, so the row of a stream that a worker had meanwhile stays: deleting it would orphan the records written then. On a disabled stream
// `enable` changes the state, and nothing else a person calls raises the revision.
const ERASE_FOUND = `gone as (delete from integrations.syncs s using found f where s.connection_id = f.connection_id and s.stream = f.stream
    and s.tenant_id = f.tenant_id and s.owner_id = f.owner_id and s.state = f.state and s.revision = f.revision returning s.connection_id, s.stream)
  delete from integrations.records r using gone where r.connection_id = gone.connection_id and r.stream = gone.stream`;

// Whether `enable` asks for the records as they are read now. With no list of fields to leave out, the one the stream has stays.
const SAME = '(s.args = excluded.args and s.omit = coalesce($9::text::jsonb, s.omit))';
// A payload without the fields, as `withoutFields` leaves them out. What leads to a field comes before it, so that a list is gone before a key is looked for
// in it, which `#-` refuses. A path of no keys changes nothing.
const PATHS_AT_ONCE = 50;
function erasing(paths: readonly string[], first: number) {
  const fields = paths.flatMap(keysOf), named = new Set(fields.map(keys => JSON.stringify(keys)));
  const params = [...new Set(fields.flatMap(keys => keys.map((_, at) => JSON.stringify(keys.slice(0, at + 1)))))].sort((a, b) => a.length - b.length);
  const left = params.reduce((payload, keys, at) => {
    const path = `array(select jsonb_array_elements_text($${String(first + at)}::text::jsonb))`;
    return `(${payload} #- ${named.has(keys) ? path : `case when jsonb_typeof(r.payload #> ${path}) = 'array' then ${path} else '{}' end`})`;
  }, 'r.payload');
  return { left, params };
}

export function syncStore(query: Query) {
  const one = async (text: string, params: Param[]) => {
    const [row] = await query(text, params);
    return row ? rowOf(row as Row) : null;
  };
  const owned = ({ tenantId, ownerId }: Owner, connectionId: string, streams?: readonly string[]) =>
    [connectionId, tenantId, ownerId, streams ? JSON.stringify(streams) : null];
  const fence = ({ connectionId, stream, revision, worker }: Claim) => [connectionId, stream, revision, worker];
  const fenced = (claim: Claim, set: string, ...params: Param[]) =>
    one(`update integrations.syncs set ${set} where ${FENCED} returning *`, [...fence(claim), ...params]);
  // The lock keeps the claim from passing to another worker until the records are written.
  const fencedRecords = (claim: Claim, set: string, where: string, ...params: Param[]) =>
    one(`with s as (select * from integrations.syncs where ${FENCED} for update),
      written as (update integrations.records r set ${set} from s where ${JOINED} and r.deleted_at is null and ${where})
      select * from s`, [...fence(claim), ...params]);
  const disable = async (connectionId: string, owner: Owner, streams?: readonly string[]): Promise<void> => {
    await query(`update integrations.syncs set state = 'disabled', ${EVICTED} where ${OWNED} and ${NAMED}`, owned(owner, connectionId, streams));
  };
  // Makes waiting streams due in so many seconds, unless they are due sooner, and answers how many it moved or noted. A reason is a wait the provider or a failure asked for.
  const due = async (connectionId: string, owner: Owner, streams: readonly string[] | undefined, seconds: number, waiting: string): Promise<number> => {
    // At once is now(), when the transaction began: a claim later in the same one compares with that. Seconds count from the clock, or a transaction
    // that has gone on for a while would use them up. The comparison is with the clock too: a call that waited for another one on this row would
    // else compare with a time before the one just written.
    const movable = `(${waiting} and (claimed_until is null or claimed_until < clock_timestamp()) and next_run_at > clock_timestamp() + $5::integer * interval '1 second')`;
    // A pass that is under way is not moved by this, whoever holds it and whatever it waits for. The first call since it began is noted, and finishPass
    // has the stream read again. A claim with no pass yet starts one after this call, which reads what the call is about. The time of a stream
    // that is moved is written too, and says nothing to the pass that begins after it.
    return (await query(`update integrations.syncs set woken_at = clock_timestamp(),
        next_run_at = case when not ${movable} then next_run_at when $5::integer = 0 then now() else clock_timestamp() + $5::integer * interval '1 second' end
      where ${OWNED} and ${NAMED} and state <> 'disabled' and (${movable} or pass is not null and (${WOKEN}) is not true) returning stream`,
    [...owned(owner, connectionId, streams), seconds])).length;
  };
  return {
    disable,
    // Answers whether a full pass has read the stream as it is asked for now.
    enable: async ({ connectionId, stream, tenantId, ownerId, provider, args, omit, everySeconds, fullEverySeconds }: Schedule): Promise<boolean> => {
      // With other arguments, or other fields left out, the sub-select finds no row, which sets all five to null, and a worker still walking the old ones is evicted:
      // what was held under them can no longer be confirmed. A record missing under them is not missing under the new ones either.
      // Every flagged record is behind its stream's generation. That finds the ones flagged while this waited too, and `missing_since` would not.
      // The generation is read from the locked row, after the wait: a full pass that began meanwhile has raised it, and flagged records behind the new one.
      return (await query(`with locked as (select generation, args, omit from integrations.syncs where connection_id = $1 and stream = $2 for update),
        forgotten as (update integrations.records r set missing_since = null from locked
          where (locked.args <> $6::text::jsonb or locked.omit <> coalesce($9::text::jsonb, locked.omit)) and r.connection_id = $1 and r.stream = $2 and r.deleted_at is null and r.generation < locked.generation)
        insert into integrations.syncs as s (connection_id, stream, tenant_id, owner_id, provider, args, every_seconds, full_every_seconds, omit)
        select $1, $2, $3, $4, $5, $6::text::jsonb, $7::integer, $8::integer, coalesce($9::text::jsonb, '[]') from (select) new left join locked on true
        on conflict (connection_id, stream) do update set tenant_id = excluded.tenant_id, owner_id = excluded.owner_id, args = excluded.args, omit = coalesce($9::text::jsonb, s.omit),
          every_seconds = excluded.every_seconds, full_every_seconds = excluded.full_every_seconds,
          state = case when s.state not in ('disabled', 'held') then s.state when not ${SAME} then 'idle'
            when s.restarts >= ${String(STUCK_RESTARTS)} then 'failing' when s.held_deletions > 0 then 'held' when s.pass is not null then 'syncing' else 'idle' end,
          held_deletions = case when ${SAME} then s.held_deletions else 0 end, incomplete = s.incomplete and ${SAME},
          reason = case when s.state = 'disabled' and s.restarts >= ${String(STUCK_RESTARTS)} and ${SAME} then 'provider_error' else s.reason end,
          restarts = case when ${SAME} then s.restarts else 0 end,
          revision = s.revision + case when ${SAME} or s.state = 'disabled' then 0 else 1 end,
          next_run_at = case when not ${SAME} then now()
            when excluded.every_seconds < s.every_seconds and s.reason is null then least(s.next_run_at, now() + excluded.every_seconds * interval '1 second')
            else s.next_run_at end,
          (pass, bookmark, fresh_as_of, last_full_at, held_generation) =
            (select s.pass, s.bookmark, s.fresh_as_of, s.last_full_at, s.held_generation where ${SAME})
        returning last_full_at is not null as whole`,
      [connectionId, stream, tenantId, ownerId, provider, JSON.stringify(args), everySeconds, fullEverySeconds, omit && JSON.stringify(omit)]))[0]?.whole === true;
    },
    // After `enable`, which waits for a page being saved and stops its turn: this sees the records it wrote, and none comes after it with the fields.
    // Their hash is forgotten, so the full pass that follows finds each changed, whatever is switched off by then: the app is handed it without the fields,
    // or gets back one that was switched on again meanwhile.
    // Only while `omit` is the stream's list, which the lock keeps it: under a later one, a record may have a field again that this would take.
    erase: async ({ connectionId, stream, omit }: { connectionId: string; stream: string; omit: readonly string[] }, paths: readonly string[]): Promise<void> => {
      for (let at = 0; at < paths.length; at += PATHS_AT_ONCE) {
        const { left, params } = erasing(paths.slice(at, at + PATHS_AT_ONCE), 4);
        await query(`with s as (select connection_id, stream from integrations.syncs where connection_id = $1 and stream = $2 and omit = $3::text::jsonb for update)
          update integrations.records r set payload = ${left}, hash = '', changed_at = now() from s where ${JOINED} and r.payload is not null and ${left} <> r.payload`,
        [connectionId, stream, JSON.stringify(omit), ...params]);
      }
    },
    // Disabling waits for a page being saved, so the second statement sees the records it wrote. After a crash between the two, or for a row that stayed, a second remove finishes.
    remove: async (connectionId: string, owner: Owner, streams?: readonly string[]): Promise<void> => {
      await disable(connectionId, owner, streams);
      await query(`with found as materialized (select * from integrations.syncs where ${OWNED} and ${NAMED} and state = 'disabled'), ${ERASE_FOUND}`,
        owned(owner, connectionId, streams));
    },
    // For a worker whose connection is gone. No claim ever reaches a disabled stream, so it goes too; an enabled one removes itself when it is due.
    removeGone: async (claim: Claim): Promise<void> => {
      await query(`with mine as (select connection_id from integrations.syncs where ${FENCED} for update),
        found as materialized (select s.* from integrations.syncs s join mine using (connection_id) where s.stream = $2 or s.state = 'disabled'),
        ${ERASE_FOUND}`, fence(claim));
    },
    // Whether any stream of these connections is still read.
    syncing: async (connectionIds: readonly string[]): Promise<boolean> => (await query(`select 1 from integrations.syncs
      where connection_id in (select jsonb_array_elements_text($1::text::jsonb)) and state <> 'disabled' limit 1`, [JSON.stringify(connectionIds)])).length > 0,
    // Only these two reasons wait for a person, who may just have acted.
    syncNow: (connectionId: string, owner: Owner, streams?: readonly string[]) =>
      due(connectionId, owner, streams, 0, "(reason is null or reason in ('reconnect_needed', 'stream_unknown'))"),
    // What a webhook says has changed is read a little later, so that the many deliveries of one edit make one run.
    // It says nothing about what a stream waits for, so every reason stands: a stream the provider refuses would else be refused again at each delivery.
    wake: (connectionId: string, owner: Owner, streams: readonly string[]) => due(connectionId, owner, streams, WAKE_SECONDS, 'reason is null'),
    // Evicting stops a worker that is mid-pass, which would otherwise finish the old pass over this one.
    restart: async (connectionId: string, owner: Owner, stream: string): Promise<boolean> => {
      return await one(`update integrations.syncs set pass = null, bookmark = null, last_full_at = null, restarts = 0, next_run_at = now(), ${EVICTED}
        where ${OWNED} and ${NAMED} returning *`, owned(owner, connectionId, [stream])) !== null;
    },
    // Only for the generation that was held, and between passes: a later full pass, under way or dropped, has raised the generation,
    // and a sweep now would delete all it has not reached. Only a complete pass holds, whatever a changes pass has found since.
    // The count is the one the person was shown: another full pass may have held more since.
    confirm: async (connectionId: string, owner: Owner, stream: string, count: number): Promise<boolean> => {
      return await one(`update integrations.syncs set confirmed_generation = generation, pass = 'sweep', incomplete = false, next_run_at = now(), ${EVICTED}
        where ${OWNED} and ${NAMED} and state = 'held' and held_generation = generation and held_deletions = $5::integer and pass is null returning *`,
      [...owned(owner, connectionId, [stream]), count]) !== null;
    },
    status: async (connectionId: string, owner: Owner): Promise<SyncStatus[]> => {
      const rows = await query(`select s.*, c.live, c.deleted from integrations.syncs s cross join lateral (
          select count(*) filter (where r.deleted_at is null)::integer as live, count(r.deleted_at)::integer as deleted
          from integrations.records r where ${JOINED}) c
        where ${OWNED} order by s.stream`, [connectionId, owner.tenantId, owner.ownerId]);
      return rows.map(row => statusOf(row as Parameters<typeof statusOf>[0]));
    },
    claim: (worker: string, claimMs: number) => one(`update integrations.syncs set claimed_by = $1, claimed_until = now() + $2::integer * interval '1 millisecond', revision = revision + 1
      where (connection_id, stream) = (
        select connection_id, stream from integrations.syncs
        where next_run_at <= now() and state <> 'disabled' and (claimed_until is null or claimed_until < now())
        order by next_run_at limit 1 for update skip locked)
      returning *`, [worker, claimMs]),
    startPass: (claim: Claim, pass: 'full' | 'changes') => fenced(claim, `pass = $5, pass_started_at = now(), incomplete = case when $5 = 'full' then false else incomplete end,
      state = case when state in ('held', 'failing', 'blocked') and not ${UNSTUCK} then state else 'syncing' end,
      reason = case when not ${UNSTUCK} then reason end, restarts = case when ${PROVEN} then 0 else restarts end,
      generation = case when $5 = 'full' then generation + 1 else generation end, bookmark = case when $5 = 'full' then null else bookmark end`, pass),
    hashes: async (connectionId: string, stream: string, ids: readonly string[]): Promise<Map<string, { hash: string; deleted: boolean }>> => {
      if (ids.length === 0) return new Map();
      const rows = await query(`select id, hash, deleted_at is not null as deleted from integrations.records
        where connection_id = $1 and stream = $2 and id in (select jsonb_array_elements_text($3::text::jsonb))`, [connectionId, stream, JSON.stringify(ids)]);
      return new Map((rows as { id: string; hash: string; deleted: boolean }[]).map(({ id, hash, deleted }) => [id, { hash, deleted }]));
    },
    // Before these records go to the app: if the page is never saved, a record that is read again counts as changed, whatever it holds, and one that is not
    // is a live record the next complete full pass misses. That goes for one marked deleted too: a sweep would never look at it again.
    // It was just read, so whatever passes missed it before count no more, and with its old generation a confirmed hold would delete it.
    // Not under a claim that has run out, though nobody has taken it: another worker may at any moment, and would deliver beside this one.
    handOver: (claim: Claim, ids: readonly string[], claimMs: number) => one(`with s as (
        update integrations.syncs set claimed_until = now() + $6::integer * interval '1 millisecond' where ${FENCED} and claimed_until > now() returning *),
      handed as (insert into integrations.records (connection_id, stream, id, tenant_id, hash, generation)
        select $1, $2, r.id, s.tenant_id, '', s.generation from s, jsonb_array_elements_text($5::text::jsonb) as r(id)
        on conflict (connection_id, stream, id) do update set hash = '', generation = excluded.generation, deleted_at = null, missing_since = null)
      select * from s`, [...fence(claim), JSON.stringify(ids), claimMs]),
    // The caller always sends the unchanged ids in `seen`, on a full pass and on a changes pass: a record a changes pass has read is at the provider,
    // and with its old generation a confirmed hold would delete it. One that is at this generation already is not written.
    // A payload is JSON text already, so it is placed as it is.
    savePage: (claim: Claim, { bookmark, incomplete, changed, seen }: Page, claimMs: number) => one(`with moved as (
        update integrations.syncs set bookmark = $5::text::jsonb, revision = revision + 1, incomplete = incomplete or $6::text::boolean,
          attempts = 0, reason = ${STUCK_REASON},
          state = case when state not in ('failing', 'blocked') then state when ${STUCK} then 'failing' else 'syncing' end,
          claimed_until = now() + $9::integer * interval '1 millisecond'
        where ${FENCED} returning *
      ), saved as (
        insert into integrations.records (connection_id, stream, id, tenant_id, hash, payload, generation)
        select $1, $2, r.id, moved.tenant_id, r.hash, r.payload, moved.generation
        from moved, jsonb_to_recordset($7::text::jsonb) as r(id text, hash text, payload jsonb)
        on conflict (connection_id, stream, id) do update
          set hash = excluded.hash, payload = excluded.payload, generation = excluded.generation,
            missing_since = null, deleted_at = null, changed_at = now()
      ), seen as (
        update integrations.records r set generation = moved.generation, missing_since = null
        from moved where r.connection_id = $1 and r.stream = $2 and r.id in (select jsonb_array_elements_text($8::text::jsonb))
          and r.generation < moved.generation
      )
      select * from moved`, [...fence(claim), bookmark && JSON.stringify(bookmark), String(incomplete),
      `[${changed.map(({ id, hash, payload }) => `{"id":${JSON.stringify(id)},"hash":${JSON.stringify(hash)},"payload":${payload ?? 'null'}}`).join()}]`,
      JSON.stringify(seen), claimMs]),
    // Both times are the database's own. A pass can take many turns on many workers, so none of them can count it alone.
    // A live record with no hash belongs to a page that was handed over and never saved: it has not changed yet, and may be gone.
    passCounts: async ({ connectionId, stream }: Claim): Promise<{ changed: number; deleted: number }> => {
      const [row] = await query(`select count(*) filter (where r.deleted_at is null and r.hash <> '')::integer as changed, count(r.deleted_at)::integer as deleted
        from integrations.syncs s join integrations.records r on ${JOINED}
        where s.connection_id = $1 and s.stream = $2 and r.changed_at >= s.pass_started_at`, [connectionId, stream]);
      return row as { changed: number; deleted: number };
    },
    // Answers false once the claim ran out and another turn has the stream, or the stream is gone.
    heartbeat: async ({ connectionId, stream, worker }: Claim, claimMs: number): Promise<boolean> =>
      await one(`update integrations.syncs set claimed_until = now() + $4::integer * interval '1 millisecond' where ${HOLDER} returning *`, [connectionId, stream, worker, claimMs]) !== null,
    release: async ({ connectionId, stream, worker }: Claim): Promise<void> => {
      await query(`update integrations.syncs set ${RELEASED} where ${HOLDER}`, [connectionId, stream, worker]);
    },
    yieldTurn: (claim: Claim) => fenced(claim, `next_run_at = now(), ${RELEASED}`),
    toSweep: (claim: Claim) => fenced(claim, `pass = 'sweep'`),
    flagMissing: (claim: Claim) => fencedRecords(claim, 'missing_since = s.generation', 'r.generation < s.generation and r.missing_since is null'),
    sweepCounts: async ({ connectionId, stream }: Claim, stable: boolean): Promise<{ live: number; gone: number }> => {
      const [row] = await query(`select count(*) filter (where r.deleted_at is null)::integer as live, count(*) filter (where ${gone(3)})::integer as gone
        from integrations.syncs s join integrations.records r on ${JOINED} where s.connection_id = $1 and s.stream = $2`, [connectionId, stream, String(stable)]);
      return row as { live: number; gone: number };
    },
    // Only for the claim that asks: the app is told to delete these before they are marked, and once another worker has started a full pass,
    // every record it has not read yet is behind the stream's generation. The mark may then never come, so their hashes are forgotten first:
    // a record that is read again counts as changed, whatever it holds, and the app gets it back. `after` is the last id of the batch before, '' for the first.
    // Null, as for a page, once the claim has run out or is another's: no ids would say that the sweep is over.
    takeGone: async (claim: Claim, stable: boolean, after: string, limit: number, claimMs: number): Promise<string[] | null> => {
      const [row] = await query(`with s as (update integrations.syncs set claimed_until = now() + $8::integer * interval '1 millisecond'
          where ${FENCED} and claimed_until > now() returning *),
        batch as (select r.id from s, integrations.records r where r.connection_id = $1 and r.stream = $2 and ${gone(5)} and r.id > $6 order by r.id limit $7::integer),
        forgotten as (update integrations.records r set hash = '' from batch where r.connection_id = $1 and r.stream = $2 and r.id = batch.id returning r.id)
        select (select coalesce(jsonb_agg(id order by id), '[]') from forgotten) as ids from s`,
      [...fence(claim), String(stable), after, limit, claimMs]);
      return row ? row.ids as string[] : null;
    },
    markDeleted: (claim: Claim, ids: readonly string[]) => fencedRecords(claim, 'deleted_at = now(), changed_at = now(), payload = null',
      'r.id in (select jsonb_array_elements_text($5::text::jsonb))', JSON.stringify(ids)),
    // An incomplete full pass counts as one, or a stream with one item that never has an id would read everything on every run.
    // A stream that was asked to run during the pass is read again in a moment, as one that was asked while it waited.
    // A confirmed sweep has read nothing: the full pass that held it has set both times already, and pass_started_at may be a later pass that was dropped.
    // It took the place of the run that was due, or that a call had asked for and left no note of, so the stream is read in a moment after it too.
    // Only a held stream is confirmed, so any other trouble it has came from the sweep's own turns, and is over once the sweep is.
    // A stuck stream stays failing over a hold: it is held, and can be confirmed, once a pass proves that it is not stuck any more.
    finishPass: (claim: Claim, held: number) => fenced(claim, `pass = null, fresh_as_of = case when ${CONFIRMED_SWEEP} then fresh_as_of else pass_started_at end,
      last_full_at = case when pass = 'changes' or ${CONFIRMED_SWEEP} then last_full_at else pass_started_at end, attempts = 0,
      restarts = case when ${UNPROVEN} then restarts else 0 end, reason = case when ${UNPROVEN} then ${STUCK_REASON} end,
      held_deletions = case when ${UNSURE} then held_deletions else $5::integer end,
      held_generation = case when ${UNSURE} then held_generation when $5::integer > 0 then generation end,
      state = case when ${UNPROVEN} and ${STUCK} then 'failing'
        when (case when ${UNSURE} then held_deletions else $5::integer end) > 0 then 'held' else 'idle' end,
      next_run_at = now() + case when ${WOKEN} or ${CONFIRMED_SWEEP} then ${String(WAKE_SECONDS)} else every_seconds end * interval '1 second', ${RELEASED}`, held),
    // A blocked stream that fails for a reason no person can act on waits for no person any more, and has read nothing yet either: it is failing.
    fail: (claim: Claim, { state, reason, retryMs, counted, restart }: Outcome) => fenced(claim, `reason = $5::text,
      next_run_at = now() + $6::double precision * interval '1 millisecond', attempts = attempts + $7::integer, restarts = restarts + $9::integer,
      state = coalesce($8::text, case when state = 'blocked' or ($7::integer > 0 and attempts + $7::integer >= ${String(FAILING_ATTEMPTS)}) or ($9::integer > 0 and restarts + $9::integer >= ${String(STUCK_RESTARTS)})
        then 'failing' else state end),
      pass = case when $9::integer > 0 then null else pass end, bookmark = case when $9::integer > 0 then null else bookmark end, ${RELEASED}`,
    reason, retryMs, counted ? 1 : 0, state ?? null, restart ? 1 : 0),
  };
}
