import type { Entry } from './catalogue.js';
import type { Client } from './client.js';
import type { Checkpoint } from './paging.js';

export type StreamPage = { raw: unknown[]; next: Checkpoint | null; done: boolean };
export type StreamInput = { args: Readonly<Record<string, unknown>>; from: Checkpoint | null; lookbackMs: number; signal: AbortSignal };
/** `changes`: a pass from a completed bookmark reads only what changed. `stable`: paging keeps its order while records come and go. */
export type Stream<C> = { changes: boolean; stable: boolean; pages(client: C, input: StreamInput): AsyncIterable<StreamPage> };
export type Source<E extends Entry = Entry> = { entry: E; minIntervalMs?: number; streams: Readonly<Record<string, Stream<Client<E>>>> };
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
