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
 * `custom`: the stream of a kind of record that only some accounts have, by the provider's name for it, or `undefined` for what cannot be such a name.
 * `fieldAt`: where its records have the field that a path of `crmRecord` names, for `omit` to leave it out. Without it, that is the path itself.
 * `follow`: has the provider send the account's webhooks to the app, and is called again and again: it finds what is there already. `unfollow` takes that back.
 */
/** The stream of a kind of record that one account made itself: `custom:` and the provider's name for it, such as `custom:Invoice__c`. */
export type CustomStream = `custom:${string}`;
export type Source<E extends Entry = Entry, Name extends string = string> = { entry: E; minIntervalMs?: number; streams: Readonly<Record<Name, Stream<Client<E>>>>;
  wakes?: (body: unknown) => readonly { account: string; streams: readonly (Name | CustomStream)[] }[];
  fieldAt?: (path: string) => readonly string[]; custom?: (object: string) => Stream<Client<E>> | undefined;
  follow?(client: Client<E>, to: Followed): Promise<void>; unfollow?(client: Client<E>, to: Omit<Followed, 'secret'>): Promise<void> };
/** A source that has the streams of accounts' own kinds of record too. */
export type CustomSource<E extends Entry, Name extends string> = Source<E, Name> & Required<Pick<Source<E, Name>, 'custom'>>;
/** A name that is written out has to be one of `Names`. One the compiler knows only as text, such as a column of a stored row, is checked when it is used. */
export type Known<Given extends string, Names extends string> = string extends Given ? Given : Names;
export type MethodAt<T, K> = K extends `${infer H}.${infer R}` ? H extends keyof T ? MethodAt<T[H], R> : never : K extends keyof T ? T[K] : never;
// The arguments of a paged operation, or any where the operation is known only as text.
type Fixed<E extends Entry, K> = MethodAt<Client<E>, K> extends (args: infer A, ...rest: never) => unknown ? Partial<A> : never;
type Walking = { walk: (operation: string, args: StreamInput['args'], options: Omit<StreamInput, 'args'>) => AsyncIterable<StreamPage> };

/** Reads paged operations of a catalogue entry as streams, each under a name of the app's. A stream's `args` win over the ones given to `enable`. */
export function catalogueSource<const E extends Entry, const Operations extends Readonly<Record<string, string>> = Readonly<Record<string, string>>>(entry: E,
  streams: { readonly [N in keyof Operations]: { operation: Known<Operations[N], Parameters<Client<E>['walk']>[0]>; args?: Fixed<E, Operations[N]>; stable?: true } },
  options?: { minIntervalMs?: number }): Source<E, keyof Operations & string>;
export function catalogueSource(entry: Entry, streams: Readonly<Record<string, { operation: string; args?: Readonly<Record<string, unknown>>; stable?: true }>>,
  options?: { minIntervalMs?: number }): Source {
  const { operations = {} } = entry;
  return { entry, ...options, streams: Object.fromEntries(Object.entries(streams).map(([name, { operation, args: fixed, stable }]) => {
    const declared = Object.hasOwn(operations, operation) ? operations[operation] : undefined;
    if (declared?.paging === undefined) throw new TypeError(`stream_unpaged: ${name}`);
    return [name, { changes: declared.since !== undefined, stable: stable === true,
      async *pages(client: Client<Entry>, { args, from, lookbackMs, signal }: StreamInput) {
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
