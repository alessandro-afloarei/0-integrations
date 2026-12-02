import type { WithLock } from './credentials.js';
import type { Checkpoint } from './paging.js';

export type { Checkpoint };

/** Slack past `until` for the last page's request and its `onPage`: about one request at the engine's default bounds and
 * one write. Not a bound: a slower page or write lets a second run start. The longest lease: Postgres's `integer`. */
const MARGIN_SECONDS = 240, MAX_LEASE_SECONDS = 2_147_483_647;

type Walking = { walk: (...call: never) => unknown }; // a client: anything with the client's `walk`
/** An operation's method on a client, by its id, nested on each `.` as the client nests it. */
type MethodAt<T, K> = K extends `${infer H}.${infer R}` ? H extends keyof T ? MethodAt<T[H], R> : never : K extends keyof T ? T[K] : never;
/** The method `sync` reads: on a client of an entry typed `Entry`, whose ids are any string, one with optional arguments
 * that yields unknown records. */
type Method<C extends Walking, K> = string extends Parameters<C['walk']>[0] ? (args?: Readonly<Record<string, unknown>>) => AsyncGenerator : MethodAt<C, K>;
/** A page of the operation: its records, typed as its own method yields them, the ids skipped, the value to store
 * after it and whether it ends the pass. */
type Page<M> = { records: (M extends (...call: never) => AsyncGenerator<infer R, unknown> ? R : unknown)[]; skipped: (string | null)[]; next: Checkpoint | null;
  done: boolean };
/** The operation, its arguments (required when its method requires them) and `onPage`, each id with its own. */
type Operation<C extends Walking, K> = K extends unknown ? { operation: K; onPage: (page: Page<Method<C, K>>) => Promise<unknown> }
  & (Method<C, K> extends (...call: infer A extends unknown[]) => unknown ? [] extends A ? { args?: A[0] } : { args: A[0] } : never) : never;
type Read = { client: { walk: (id: string, args: unknown, options: { from: Checkpoint | null }) => AsyncIterable<Page<unknown>> };
  operation: string; args?: unknown; from: Checkpoint | null; lock: WithLock; key: string; until: number; onPage: (page: Page<unknown>) => Promise<unknown> };

/** Reads a paged operation from `from` under a lease on `key`, handing each page to `onPage` and asking for the next one
 * only once it returned; no page starts after `until` (epoch milliseconds). `done` once a pass has ended, with the
 * value its last page gave (null, or on a `since` list the next pass's start). `'busy'` while another run holds `key`. */
export async function sync<C extends Walking, K extends Parameters<C['walk']>[0] & string>(input: {
  client: C; from: Checkpoint | null; lock: WithLock; key: string; until: number;
} & Operation<C, K>): Promise<{ next: Checkpoint | null; done: boolean } | 'busy'> {
  const { client, operation, args, from, lock, key, until, onPage } = input as unknown as Read;
  const left = until - Date.now(), start = performance.now(), past = () => performance.now() - start >= left;
  const lease = Math.max(1, Math.ceil(left / 1000) + MARGIN_SECONDS);
  if (!(lease <= MAX_LEASE_SECONDS)) throw new TypeError('until_invalid');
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
