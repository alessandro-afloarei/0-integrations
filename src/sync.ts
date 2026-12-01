import type { WithLock } from './credentials.js';
import type { Checkpoint } from './paging.js';

export type { Checkpoint };

/** One page's request at the engine's default bounds, at most: two attempts, each 30 s for its answer and 30 s for its
 * body, and up to 60 s waited between them. A request of the run still going this long after `until` is aborted. */
const PAGE_MS = 180_000;
/** The last page's `onPage` (one write), after that, before the lease runs out. */
const SAVE_MS = 60_000;

/** A client: anything with the client's `walk`. */
type Walking = { walk: (...call: never) => unknown };
/** An operation's method on a client, by its id, nested on each `.` as the client nests it. */
type MethodAt<T, K> = K extends `${infer H}.${infer R}` ? H extends keyof T ? MethodAt<T[H], R> : never : K extends keyof T ? T[K] : never;
/** The method `sync` reads: on a client of an entry typed `Entry`, whose ids are any string, one with optional arguments
 * that yields unknown records. */
type Method<C extends Walking, K> = string extends Parameters<C['walk']>[0] ? (args?: Readonly<Record<string, unknown>>) => AsyncGenerator : MethodAt<C, K>;
/** A page of the operation: its records, typed as its own method yields them, the ids skipped, the value to store. */
type Page<M> = { records: (M extends (...call: never) => AsyncGenerator<infer R, unknown> ? R : unknown)[]; skipped: (string | null)[]; next: Checkpoint | null };
/** The operation's arguments: required when its method requires them. */
type ArgsOf<M> = M extends (...call: infer C extends unknown[]) => unknown ? [] extends C ? { args?: C[0] } : { args: C[0] } : never;
type Walk = { walk: (id: string, args: unknown, options: { from: Checkpoint | null; signal: AbortSignal }) => AsyncIterable<Page<unknown>> };

/** Reads a paged operation from `from` under a lease on `key`, handing each page to `onPage` and asking for the next one
 * only once it returned; no page starts after `until` (epoch milliseconds). The lease outlives `until` by the margins
 * above, and no request of the run outlives the lease. `'busy'` while another run holds `key`. */
export async function sync<C extends Walking, K extends Parameters<C['walk']>[0] & string>(input: {
  client: C; operation: K; from: Checkpoint | null; lock: WithLock; key: string; until: number;
  onPage: (page: Page<Method<C, K>>) => Promise<void>;
} & ArgsOf<Method<C, K>>): Promise<{ next: Checkpoint | null; done: boolean } | 'busy'> {
  const { client, operation, from, lock, key, until, onPage } = input;
  if (!Number.isFinite(until)) throw new TypeError('until_invalid');
  return lock(key, Math.max(1, Math.ceil((until - Date.now() + PAGE_MS + SAVE_MS) / 1000)), async () => {
    let next = from;
    if (Date.now() >= until) return { next, done: false };
    const signal = AbortSignal.timeout(until - Date.now() + PAGE_MS);
    for await (const page of (client as unknown as Walk).walk(operation, input.args, { from, signal })) {
      await onPage(page);
      next = page.next;
      if (next !== null && Date.now() >= until) return { next, done: false };
    }
    return { next: null, done: true };
  });
}
