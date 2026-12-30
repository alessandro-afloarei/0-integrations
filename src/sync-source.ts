import type { Entry } from './catalogue.js';
import type { Client } from './client.js';
import { instant, type Checkpoint } from './paging.js';
import { httpDate } from './retry-after.js';

export type StreamPage = { raw: unknown[]; next: Checkpoint | null; done: boolean };
export type StreamInput = { args: Readonly<Record<string, unknown>>; from: Checkpoint | null; lookbackMs: number; signal: AbortSignal };
/** `changes`: a pass from a completed bookmark reads only what changed. `stable`: paging keeps its order while records come and go. */
export type Stream<C> = { changes: boolean; stable: boolean; pages(client: C, input: StreamInput): AsyncIterable<StreamPage> };
/** Where an account's webhooks go: the app's address for them, what they sign in with there, and the account as the entry's `identify` names it. */
export type Followed = { url: string; secret: string; account: string; signal?: AbortSignal };
/**
 * `wakes`: for the JSON body of one of the provider's webhook deliveries, which may be anything, the accounts it is about, each as the entry's `identify` names it,
 * with the streams that may have changed there.
 * `follow`: has the provider send the account's webhooks to the app, and is called again and again: it finds what is there already. `unfollow` takes that back.
 */
export type Source<E extends Entry = Entry> = { entry: E; minIntervalMs?: number; streams: Readonly<Record<string, Stream<Client<E>>>>;
  wakes?: (body: unknown) => readonly { account: string; streams: readonly string[] }[];
  follow?(client: Client<E>, to: Followed): Promise<void>; unfollow?(client: Client<E>, to: Omit<Followed, 'secret'>): Promise<void> };
type Walking = { walk: (operation: string, args: StreamInput['args'], options: Omit<StreamInput, 'args'>) => AsyncIterable<StreamPage> };

export function catalogueSource<const E extends Entry>(entry: E,
  streams: Readonly<Record<string, { operation: string; args?: Readonly<Record<string, unknown>>; stable?: true }>>,
  options?: { minIntervalMs?: number }): Source<E> {
  const { operations = {} }: Entry = entry;
  return { entry, ...options, streams: Object.fromEntries(Object.entries(streams).map(([name, { operation, args: fixed, stable }]) => {
    const declared = Object.hasOwn(operations, operation) ? operations[operation] : undefined;
    if (declared?.paging === undefined) throw new TypeError(`stream_unpaged: ${name}`);
    return [name, { changes: declared.since !== undefined, stable: stable === true,
      async *pages(client: Client<E>, { args, from, lookbackMs, signal }: StreamInput) {
        const walk = (client as unknown as Walking).walk(operation, { ...args, ...fixed }, { from, lookbackMs, signal });
        for await (const { raw, next, done } of walk) yield { raw, next, done };
      } }];
  })) };
}

/**
 * When a pass of a hand-written stream began, which is the time its changes passes read from. As in a walk of the catalogue, the first answer of the pass decides
 * it, from the answer's own date: the clock here may run ahead, which would skip changes. With no usable date it stays where it was, and a first pass leaves none.
 * `changes: false` is for a stream that reads its whole list on every pass.
 */
export function passStart(from: Checkpoint | null, changes = true) {
  const since = changes ? from?.since : undefined;
  let started = typeof from?.page === 'string' ? from.started ?? '' : undefined;
  return {
    since,
    async timed<R extends { headers: Headers }>(send: () => Promise<R>): Promise<R> {
      const before = Date.now(), sending = performance.now(), response = await send();
      const date = httpDate(response.headers.get('date') ?? '', before);
      started ??= date === null ? since ?? '' : instant(Math.min(before, date - (performance.now() - sending)) - 1000);
      return response;
    },
    /** The bookmark after a page: a place in the pass, or `null` for its end. */
    next: (page: string | null): Checkpoint | null => (page === null ? changes && started ? { page: null, since: started } : null
      : { page, ...(started && { started }), ...(since === undefined ? {} : { since }) }),
  };
}
