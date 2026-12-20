import type { WithLock } from './credentials.js';
import type { Checkpoint } from './paging.js';

export type { Checkpoint };

const MARGIN_SECONDS = 240, MAX_LEASE_SECONDS = 2_147_483_647;
type Walking = { walk: (...call: never) => unknown };
type MethodAt<T, K> = K extends `${infer H}.${infer R}` ? H extends keyof T ? MethodAt<T[H], R> : never : K extends keyof T ? T[K] : never;
type Method<C extends Walking, K> = string extends Parameters<C['walk']>[0] ? (args?: Readonly<Record<string, unknown>>) => AsyncGenerator : MethodAt<C, K>;
type Page<M> = { records: (M extends (...call: never) => AsyncGenerator<infer R, unknown> ? R : unknown)[]; skipped: (string | null)[]; next: Checkpoint | null; done: boolean };
type Operation<C extends Walking, K> = K extends unknown ? { operation: K; onPage: (page: Page<Method<C, K>>) => Promise<unknown> }
  & (Method<C, K> extends (...call: infer A extends unknown[]) => unknown ? [] extends A ? { args?: A[0] } : { args: A[0] } : never) : never;
type Read = { client: { walk: (id: string, args: unknown, options: { from: Checkpoint | null }) => AsyncIterable<Page<unknown>> };
  operation: string; args?: unknown; from: Checkpoint | null; lock: WithLock; key: string; until: number; onPage: (page: Page<unknown>) => Promise<unknown> };

export async function sync<C extends Walking, K extends Parameters<C['walk']>[0] & string>(input: {
  client: C; from: Checkpoint | null; lock: WithLock; key: string; until: number;
} & Operation<C, K>): Promise<{ next: Checkpoint | null; done: boolean } | 'busy'> {
  const { client, operation, args, from, lock, key, until, onPage } = input as unknown as Read;
  if (!Number.isFinite(until)) throw new TypeError('until_invalid');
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
