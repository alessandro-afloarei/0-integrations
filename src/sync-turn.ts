import { MAX_PACE_MS } from './credentials.js';
import { GrantRevoked, ProviderHttpError, RefreshBusy } from './errors.js';
import type { Outcome, SyncRow } from './sync-store.js';

const FIRST_WAIT_MS = 30_000, LONGEST_WAIT_MS = 3_600_000, RATE_LIMIT_MS = 60_000, REFRESH_MS = 5000, PERSON_MS = 900_000;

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
