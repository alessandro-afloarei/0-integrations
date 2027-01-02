import { MAX_PACE_MS } from './credentials.js';
import { GrantRevoked, ProviderHttpError, RefreshBusy } from './errors.js';
import { recordHash, recordId, storedPayload } from './sync-records.js';
import type { ChangedRecord, Outcome, SyncRow } from './sync-store.js';

const FIRST_WAIT_MS = 30_000, LONGEST_WAIT_MS = 3_600_000, RATE_LIMIT_MS = 60_000, REFRESH_MS = 5000, PERSON_MS = 900_000;

// The later of two items with one id wins. An item with no usable id makes the page incomplete.
export function pageItems(raw: readonly unknown[]) {
  const items = new Map<string, unknown>();
  let incomplete = false;
  for (const item of raw) {
    const id = recordId(item);
    if (id === null) incomplete = true;
    else items.set(id, item);
  }
  return { items, incomplete };
}

// A record is unchanged only where a live one has its hash; one that is marked deleted comes back as new.
export function pageChanges(items: ReadonlyMap<string, unknown>, stored: ReadonlyMap<string, { hash: string; deleted: boolean }>, keep: boolean) {
  const records: { id: string; raw: unknown; kind: 'new' | 'changed' }[] = [], changed: ChangedRecord[] = [], seen: string[] = [];
  for (const [id, item] of items) {
    const known = stored.get(id), hash = recordHash(item);
    if (known?.hash === hash && !known.deleted) { seen.push(id); continue; }
    records.push({ id, raw: item, kind: known && !known.deleted ? 'changed' : 'new' });
    // Before onChanges, which may write on the record it is given.
    changed.push({ id, hash, payload: keep ? storedPayload(item) : null });
  }
  return { records, changed, seen };
}

export const passOf = ({ bookmark, lastFullAt, fullEverySeconds }: Pick<SyncRow, 'bookmark' | 'lastFullAt' | 'fullEverySeconds'>, changes: boolean, now: number) =>
  (changes && bookmark !== null && lastFullAt !== null && now - Date.parse(lastFullAt) < fullEverySeconds * 1000 ? 'changes' : 'full');

// What ends a turn that is no error of the provider or of the client.
export class TurnStopped extends Error {
  constructor(readonly reason: 'reconnect_needed' | 'stream_unknown' | 'id_missing' | 'destination_failed', options?: ErrorOptions) { super(reason, options); }
}

export function outcomeOf(error: unknown, { attempts, restarts, pass, bookmark }: Pick<SyncRow, 'attempts' | 'restarts' | 'pass' | 'bookmark'>): Outcome {
  const growing = (times: number) => Math.min(LONGEST_WAIT_MS, FIRST_WAIT_MS * 2 ** times) * (0.5 + Math.random() / 2);
  const again = growing(attempts), startOver = { reason: 'provider_error', retryMs: growing(restarts), restart: true } as const;
  // Otherwise the next request is the first of a full pass already, and a restart would change nothing. A sweep has no request to refuse, and is not dropped.
  const canRestart = pass !== 'sweep' && (pass === 'changes' || bookmark !== null);
  if (error instanceof ProviderHttpError) {
    // A stated wait of 0 is none: the provider would be asked again at once, for as long as it says so. One of years is a time sent as a wait.
    if (error.code === 'rate_limited') return { reason: 'rate_limited', retryMs: Math.min(error.retryAfterMs || RATE_LIMIT_MS, MAX_PACE_MS), counted: false };
    if (error.code === 'unavailable') return { reason: 'provider_unavailable', retryMs: again, counted: true };
    // A 403 has this code too, and a new key may not change it: it has a reason of its own. `open` flags the connection only when the sign-in check refuses the key too.
    if (error.code === 'rejected' && error.status === 401) return { state: 'blocked', reason: 'reconnect_needed', retryMs: PERSON_MS, counted: false };
    // The bookmark may be what the provider refuses, as an expired cursor is. One inside a loop of cursors never leads out of it, and the pages saved there reset the attempts.
    const refused = error.code === 'rejected' && error.status === 403 ? 'access_denied' : 'provider_error';
    return canRestart && (attempts >= 2 || error.detail === 'cursor_repeated') ? { ...startOver, reason: refused, counted: true } : { reason: refused, retryMs: again, counted: true };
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
