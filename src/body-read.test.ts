import { randomUUID } from 'node:crypto';
import { getEventListeners } from 'node:events';
import { createServer, type IncomingMessage, type RequestOptions, type ServerResponse } from 'node:http';
import type { AddressInfo, Socket } from 'node:net';
import { gzipSync } from 'node:zlib';
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { defineProvider } from './catalogue.js';
import { client } from './client.js';
import { ProviderHttpError } from './errors.js';
import { guardedFetch } from './guard.js';

// Every case runs on loopback, through two transports: the library's own fetch (`guardedFetch`, whose `node:https` is
// the real one but for `stand-in.test`, dialled over `node:http` to the local server with a public remote address, as
// guard.test.ts does), and an app's fetch that hands the platform's fetch each request. The server records, for each connection,
// when it saw the client close it, and how many bytes of an answer it managed to write. No case bounds how long anything
// takes: each awaits the event it is about (a call's end, a connection's close) up to `LIMIT`, which only an event that
// never comes reaches.
vi.mock('node:https', async () => {
  const https = await vi.importActual<typeof import('node:https')>('node:https');
  const http = await vi.importActual<typeof import('node:http')>('node:http');
  return { Agent: https.Agent, request(url: URL, options: RequestOptions) {
    if (url.hostname !== 'stand-in.test') return https.request(url, options);
    const outgoing = http.request({ ...options, agent: undefined, host: '127.0.0.1', port: url.port, path: url.pathname + url.search });
    outgoing.on('socket', socket => Object.defineProperty(socket, 'remoteAddress', { get: () => '8.8.8.8', configurable: true }));
    return outgoing;
  } };
});

/** The entry's timeout. */
const TIMEOUT = 200;
/** How long a case waits for a call to end or a connection to close before it says it did not. */
const LIMIT = 10_000;

/** A connection that carried a request: the platform's fetch also opens a spare one, which carries none, as one it
 * closed goes. */
type Connection = { closed: Promise<void>; written: number };
const connections: Connection[] = [];
const bySocket = new WeakMap<Socket, Connection>();
let answer: (request: IncomingMessage, response: ServerResponse, connection: Connection) => void = (_request, response) => { response.end(); };
/** The path of each request the server saw in a case. A request an earlier case's call sent can still arrive in a later one
 * (100 stalled calls under load): a case counts only requests to its own path (`fresh`). */
const paths: string[] = [];
const fresh = () => `/${randomUUID()}`;
const sentTo = (path: string) => paths.filter(seen => seen === path).length;
/** Called as each request reaches the server. */
let arrived: () => void = () => undefined;
/** The requests the app's fetch below made in a case. */
const made: Request[] = [];
const server = createServer((request, response) => {
  paths.push(request.url ?? '');
  arrived();
  const { socket } = request;
  let connection = bySocket.get(socket);
  if (connection === undefined) {
    const opened: Connection = { closed: new Promise(resolve => { socket.once('close', () => { resolve(); }); }), written: 0 };
    bySocket.set(socket, opened);
    connections.push(opened);
    connection = opened;
  }
  answer(request, response, connection);
});
let port = 0;
const wait = (ms: number) => new Promise(resolve => { setTimeout(resolve, ms); });
beforeAll(async () => {
  server.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  port = (server.address() as AddressInfo).port;
});
afterAll(() => { server.closeAllConnections(); server.close(); });
// Each case opens its own connections: one a transport kept alive from the case before would be no new one to watch.
beforeEach(async () => {
  server.closeAllConnections();
  await wait(10);
  connections.length = 0;
  paths.length = 0;
  arrived = () => undefined;
  made.length = 0;
});

const XML = { 'content-type': 'application/xml' };
/** The head and the start of a body, then nothing: the connection stays open until the client closes it. */
const stalled = (status: number) => (_request: IncomingMessage, response: ServerResponse) => {
  response.writeHead(status, XML);
  response.write('<Error><Code>NoRetry</Code>');
};
/** The head at once, then `body` in ten pieces, 10 ms apart, the last one once `last` has settled. */
const trickled = (status: number, body: string, last: Promise<unknown> = Promise.resolve()) => (_request: IncomingMessage, response: ServerResponse) => {
  response.writeHead(status, XML);
  const size = Math.ceil(body.length / 10);
  const part = (piece: number) => body.slice(piece * size, (piece + 1) * size);
  for (let piece = 0; piece < 9; piece++) setTimeout(() => { if (!response.destroyed) response.write(part(piece)); }, 10 * (piece + 1));
  void last.then(() => { setTimeout(() => { if (!response.destroyed) response.end(part(9)); }, 100); });
};
/** 64 MiB in 64 KiB chunks, each written once the last was taken, counted only once the socket took it. */
const flooded = (status: number) => (_request: IncomingMessage, response: ServerResponse, connection: Connection) => {
  const chunk = Buffer.alloc(64 * 1024, 0x20);
  response.writeHead(status, XML);
  const next = () => {
    if (response.destroyed || connection.written >= 64 * 1024 * 1024) { response.end(); return; }
    response.write(chunk, error => { if (!error) { connection.written += chunk.length; next(); } });
  };
  response.write('<Error><Code>NoRetry</Code>');
  next();
};

const MIB = 1024 * 1024;
const JSON_TYPE = { 'content-type': 'application/json' };
/** `prefix`, then 64 MiB in 64 KiB chunks as `flooded` writes them. */
const floodedJson = (status: number, prefix: string) => (_request: IncomingMessage, response: ServerResponse, connection: Connection) => {
  const chunk = Buffer.alloc(64 * 1024, 0x61);
  response.writeHead(status, JSON_TYPE);
  const next = () => {
    if (response.destroyed || connection.written >= 64 * MIB) { response.end(); return; }
    response.write(chunk, error => { if (!error) { connection.written += chunk.length; next(); } });
  };
  response.write(prefix);
  next();
};
/** A read's deadline in R8, a length no other timer of a case has. */
const DEADLINE = 300;
/** Counts the timers of `ms` that ran out, whoever set them: each is a deadline of a body's read. */
const deadlines = (ms: number) => {
  const set = globalThis.setTimeout;
  let fired = 0;
  const spy = vi.spyOn(globalThis, 'setTimeout').mockImplementation(((handler: (...args: unknown[]) => void, delay?: number, ...rest: unknown[]) =>
    Reflect.apply(set, globalThis, [delay === ms ? (...args: unknown[]) => { fired++; handler(...args); } : handler, delay, ...rest]) as unknown) as typeof setTimeout);
  return { fired: () => fired, restore: () => { spy.mockRestore(); } };
};

const TRANSPORTS = {
  guardedFetch,
  // The engine sends to https alone: this app's fetch hands the platform's the same request on loopback's plain http.
  // It holds each request it makes for the case, as a transport holds its own while a body is live: the platform's
  // fetch follows a Request's signal only while that Request lives.
  "an app's fetch over the platform's": (async (input, init) => {
    const request = new Request(input, init);
    const sent = new Request(request.url.replace('https://stand-in.test', 'http://127.0.0.1'), request);
    made.push(request, sent);
    return globalThis.fetch(sent);
  }) as typeof globalThis.fetch,
} as const;
const base = () => `https://stand-in.test:${String(port)}`;
type Transport = keyof typeof TRANSPORTS;
const transports = Object.keys(TRANSPORTS) as Transport[];

/** The entry's own base; every call goes to the transport's, given as the app's own. */
const BASE = 'https://api.acme.test/v1';
/** An XML entry whose errors' code is the detail, retried once unless the code is `NoRetry`. */
const xmlEntry = (timeoutMs = TIMEOUT) => defineProvider({ id: 'listed', name: 'Listed', auth: [{ kind: 'key' }],
  http: { baseUrl: BASE, xml: true, timeoutMs, retry: { limit: 1, maxWaitMs: 10, unless: [{ path: 'Error.Code', equals: 'NoRetry' }] } }, errors: { detail: 'Error.Code' } });
const jsonEntry = (timeoutMs = TIMEOUT) => defineProvider({ id: 'jsoned', name: 'Jsoned', auth: [{ kind: 'key' }], http: { baseUrl: BASE, timeoutMs },
  operations: { 'files.download': { path: '/f', result: 'bytes' } } });
/** A JSON entry whose errors' code is the detail, retried once, after the wait its body states, unless the code is `NoRetry`. */
const retried = (timeoutMs: number) => defineProvider({ id: 'jsoned', name: 'Jsoned', auth: [{ kind: 'key' }], http: { baseUrl: BASE, timeoutMs,
  retry: { limit: 1, maxWaitMs: 10, wait: { path: 'wait', unit: 's' }, unless: [{ path: 'code', equals: 'NoRetry' }] } }, errors: { detail: 'code' } });

/** Whether `event` settles within `ms`; the timer goes with it, so no case leaves one to the next. */
const within = (event: Promise<unknown>, ms = LIMIT) => new Promise<boolean>(resolve => {
  const timer = setTimeout(() => { resolve(false); }, ms);
  const settled = () => { clearTimeout(timer); resolve(true); };
  void event.then(settled, settled);
});
/** What a call ended with (`'still running'` past the limit), and whether every connection it opened was then closed by
 * the client. */
const run = async (call: () => Promise<unknown>) => {
  const ending = call().catch((error: unknown) => error);
  const outcome = await within(ending) ? await ending : 'still running';
  const closed = connections.length > 0 && (await Promise.all(connections.map(({ closed }) => within(closed)))).every(Boolean);
  return { outcome, closed };
};
const unavailable = (status: number | null, detail: string | null = null) => new ProviderHttpError('unavailable', status, detail);

describe.each(transports)('over %s', name => {
  const fetch = TRANSPORTS[name];
  const api = (timeoutMs?: number) => client(xmlEntry(timeoutMs), { token: 'k', fetch, baseUrl: base() });

  test("R1: an XML 503 whose body completes past the timeout is unread for the retry and the answer alike: classified by its status, no detail, one request", async () => {
    // The body's last piece waits for the call's end: whatever the call read, it read before the body was whole, and only
    // the read's timeout ends it. That timeout is half the case's limit, so no load makes the head itself miss it.
    let ended: () => void = () => undefined;
    answer = trickled(503, '<Error><Code>NoRetry</Code></Error>', new Promise<void>(resolve => { ended = resolve; }));
    const path = fresh();
    const { outcome } = await run(() => api(LIMIT / 2).json(path).finally(ended));
    expect({ outcome, requests: sentTo(path) }).toEqual({ outcome: unavailable(503), requests: 1 });
  });

  test("R1: an XML 503 whose body completes within the timeout is read once, for the retry and the answer: its `unless` holds, its code the detail", async () => {
    // Each piece is written once the last has reached the socket, no timer between them, and the entry's timeout is past
    // the case's own limit: no load can make the read miss it.
    answer = (_request, response) => {
      const pieces = ['<Error>', '<Code>', 'NoRetry', '</Code>', '</Error>'];
      response.writeHead(503, XML);
      const next = () => { const piece = pieces.shift(); if (piece === undefined) response.end(); else response.write(piece, next); };
      next();
    };
    const reads = vi.spyOn(ReadableStream.prototype, 'getReader');
    const path = fresh();
    const { outcome } = await run(() => api(6 * LIMIT).json(path));
    const count = reads.mock.calls.length;
    reads.mockRestore();
    expect({ outcome, requests: sentTo(path), reads: count }).toEqual({ outcome: unavailable(503, 'NoRetry'), requests: 1, reads: 1 });
  });

  test.each([['a 2xx', 200, 'GET'], ['a final error', 500, 'POST'], ['a retryable error', 503, 'GET']] as const)(
    'R2: a stalled XML body on %s ends as unavailable, its connection closed by the client', async (_label, status, method) => {
      answer = stalled(status);
      const { outcome, closed } = await run(() => api().json('/x', { method }));
      expect({ outcome, closed }).toEqual({ outcome: unavailable(status === 200 ? null : status), closed: true });
    });

  test.each([['a 2xx', 200], ['an error', 500]] as const)("R3: the caller's abort during an XML body's read on %s ends it as unavailable before the timeout, its connection closed", async (_label, status) => {
    answer = stalled(status);
    const controller = new AbortController();
    // As the engine's one read of the body (R1 counts it) is pending: the entry's timeout is past the limit, so only the
    // abort can end the call in it, and an abort that came before the head would leave `reading` false.
    let reading = false;
    const getReader = Object.getOwnPropertyDescriptor(ReadableStream.prototype, 'getReader')?.value as (this: ReadableStream<Uint8Array>) => ReadableStreamDefaultReader<Uint8Array>;
    const reads = vi.spyOn(ReadableStream.prototype, 'getReader').mockImplementation(function (this: ReadableStream<Uint8Array>) {
      const reader = getReader.call(this);
      const read = reader.read.bind(reader);
      reader.read = () => {
        const pending = read();
        if (!controller.signal.aborted) { reading = true; controller.abort(); }
        return pending;
      };
      return reader;
    } as typeof ReadableStream.prototype.getReader);
    const { outcome, closed } = await run(() => api(6 * LIMIT).json('/x', { signal: controller.signal })).finally(() => { reads.mockRestore(); });
    expect({ outcome, closed, reading }).toEqual({ outcome: unavailable(null), closed: true, reading: true });
  });

  test.each([['a 2xx', 200, new ProviderHttpError('invalid_response', 200, null)], ['an error', 500, unavailable(500)]] as const)(
    'R4: an XML body past the cap on %s stops its read and closes its connection, the rest never sent', async (_label, status, expected) => {
      answer = flooded(status);
      const { outcome, closed } = await run(() => api(LIMIT).json('/x', { method: 'POST' }));
      const [connection] = connections;
      expect({ outcome, closed, stopped: (connection?.written ?? 0) < 32 * 1024 * 1024 }).toEqual({ outcome: expected, closed: true, stopped: true });
    });

  test('R4: an XML 2xx past the cap through request() is invalid_response with its status, its read stopped and its connection closed, the rest never sent', async () => {
    answer = flooded(200);
    const { outcome, closed } = await run(() => api(LIMIT).request('/x', { method: 'POST' }));
    const [connection] = connections;
    expect({ outcome, closed, stopped: (connection?.written ?? 0) < 32 * 1024 * 1024 })
      .toEqual({ outcome: new ProviderHttpError('invalid_response', 200, null), closed: true, stopped: true });
  });

  test('R6: a stalled JSON 2xx ends as unavailable, its connection closed by the client', async () => {
    answer = (_request, response) => { response.writeHead(200, { 'content-type': 'application/json' }); response.write('{"a":'); };
    const { outcome, closed } = await run(() => client(jsonEntry(), { token: 'k', fetch, baseUrl: base() }).json('/x'));
    expect({ outcome, closed }).toEqual({ outcome: unavailable(null), closed: true });
  });

  test('R7: a JSON error whose body stalls ends classified by its status once its read times out, its connection closed', async () => {
    answer = (_request, response) => { response.writeHead(500, { 'content-type': 'application/json' }); response.write('{"a":'); };
    const { outcome, closed } = await run(() => client(jsonEntry(), { token: 'k', fetch, baseUrl: base() }).json('/x', { method: 'POST' }));
    expect({ outcome, closed }).toEqual({ outcome: unavailable(500), closed: true });
  });

  test('R8: a JSON 503 whose body stalls, on an entry that waits what a body states, is read once under one deadline for the retry and the answer: one request, one read, one deadline run out', async () => {
    answer = (_request, response) => { response.writeHead(503, JSON_TYPE); response.write('{"code":'); };
    const counted = deadlines(DEADLINE);
    const reads = vi.spyOn(ReadableStream.prototype, 'getReader');
    const path = fresh();
    const { outcome, closed } = await run(() => client(retried(DEADLINE), { token: 'k', fetch, baseUrl: base() }).json(path));
    const count = reads.mock.calls.length;
    reads.mockRestore();
    counted.restore();
    expect({ outcome, closed, requests: sentTo(path), reads: count, deadlines: counted.fired() })
      .toEqual({ outcome: unavailable(503), closed: true, requests: 1, reads: 1, deadlines: 1 });
  });

  test('R8: a JSON 503 whose body arrives in time is read once, for the retry and the answer: its `unless` holds, its code the detail, one request, one read', async () => {
    answer = (_request, response) => {
      const pieces = ['{"code"', ':"NoRetry"', ',"wait":0}'];
      response.writeHead(503, JSON_TYPE);
      const next = () => { const piece = pieces.shift(); if (piece === undefined) response.end(); else response.write(piece, next); };
      next();
    };
    const reads = vi.spyOn(ReadableStream.prototype, 'getReader');
    const path = fresh();
    const { outcome } = await run(() => client(retried(6 * LIMIT), { token: 'k', fetch, baseUrl: base() }).json(path));
    const count = reads.mock.calls.length;
    reads.mockRestore();
    expect({ outcome, requests: sentTo(path), reads: count }).toEqual({ outcome: unavailable(503, 'NoRetry'), requests: 1, reads: 1 });
  });

  test('R9: a JSON 503 past the error bound is read by the retry no further than the answer reads it: its code unread, retried once, each connection closed with the rest never sent', async () => {
    answer = floodedJson(503, '{"code":"NoRetry","pad":"');
    const path = fresh();
    const { outcome, closed } = await run(() => client(retried(LIMIT), { token: 'k', fetch, baseUrl: base() }).json(path));
    expect({ outcome, closed, requests: sentTo(path), stopped: connections.every(({ written }) => written < 32 * MIB) })
      .toEqual({ outcome: unavailable(503), closed: true, requests: 2, stopped: true });
  });

  test('R9: a gzip JSON error whose decoded body passes the error bound is classified by its status alone, its code unread, its connection closed', async () => {
    const packed = gzipSync(Buffer.concat([Buffer.from('{"code":"NoRetry","pad":"'), Buffer.alloc(11 * MIB, 0x61), Buffer.from('"}')]));
    answer = (_request, response) => { response.writeHead(500, { ...JSON_TYPE, 'content-encoding': 'gzip' }).end(packed); };
    const { outcome, closed } = await run(() => client(retried(LIMIT), { token: 'k', fetch, baseUrl: base() }).json('/x', { method: 'POST' }));
    expect({ outcome, closed }).toEqual({ outcome: unavailable(500), closed: true });
  });

  test.each([['a read pending', true], ['no read pending', false]] as const)("R7: a download's body the caller cancels with %s closes its connection", async (_label, pending) => {
    answer = (_request, response) => { response.writeHead(200); response.write('bytes'); };
    const { outcome, closed } = await run(async () => {
      const download = await client(jsonEntry(LIMIT), { token: 'k', fetch, baseUrl: base() }).files.download();
      const reader = download.body?.getReader();
      await reader?.read();
      if (pending) void reader?.read().catch(() => undefined);
      await wait(20);
      await reader?.cancel();
      return 'cancelled';
    });
    expect({ outcome, connections: connections.length, closed }).toEqual({ outcome: 'cancelled', connections: 1, closed: true });
  });

  test.each([1, 12, 100])("R5: %i XML calls on one caller's signal, each body stalled past the timeout, leave the signal's listeners and the process's timers as they were", async count => {
    answer = stalled(200);
    // What an earlier case's server left pending ends first: only the engine's timers are counted.
    await wait(TIMEOUT * 2);
    const controller = new AbortController();
    const timers = () => process.getActiveResourcesInfo().filter(kind => kind === 'Timeout').length;
    const before = { listeners: getEventListeners(controller.signal, 'abort').length, timers: timers() };
    const calls = client(xmlEntry(20), { token: 'k', fetch, baseUrl: base() });
    await Promise.all(Array.from({ length: count }, () => calls.json('/x', { signal: controller.signal }).catch(() => undefined)));
    await wait(50);
    expect({ listeners: getEventListeners(controller.signal, 'abort').length, timers: timers() }).toEqual(before);
  });
}, 3 * LIMIT);

// A JSON 2xx's bound, at its full size, on an app's fetch whose body repeats one chunk: holding a chunk costs the test
// nothing, so only what the engine builds from them is new memory. `pulled` counts the bytes the body gave, each pull
// one chunk.
const JSON_BOUND = 256 * MIB;
const streamed = (prefix: string, size: number) => {
  const chunk = new Uint8Array(MIB).fill(0x20);
  const state = { pulled: 0, cancelled: false };
  let left = size;
  const body = new ReadableStream<Uint8Array>({
    start(controller) { controller.enqueue(new TextEncoder().encode(prefix)); left -= prefix.length; },
    pull(controller) {
      if (left <= 0) { controller.close(); return; }
      const piece = left >= MIB ? chunk : chunk.subarray(0, left);
      left -= piece.byteLength;
      state.pulled += piece.byteLength;
      controller.enqueue(piece);
    },
    cancel() { state.cancelled = true; },
  });
  return { state, fetch: (() => Promise.resolve(new Response(body, { headers: JSON_TYPE }))) as typeof globalThis.fetch };
};

test('R10: a JSON 2xx of exactly 256 MiB as received is read whole', async () => {
  const { fetch } = streamed('{"a":1}', JSON_BOUND);
  await expect(client(jsonEntry(LIMIT), { token: 'k', fetch }).json('/x')).resolves.toEqual({ a: 1 });
}, 3 * LIMIT);

// A body whose last byte has already been given has ended: there is nothing left to cancel.
test.each([['1 byte', 1, false], ['16 MiB', 16 * MIB, true]] as const)('R10: a JSON 2xx %s past 256 MiB is invalid_response with its status, its read stopped within a chunk of the bound and a body not yet ended cancelled', async (_label, over, cancelled) => {
  const { state, fetch } = streamed('{"a":1}', JSON_BOUND + over);
  const outcome = await client(jsonEntry(LIMIT), { token: 'k', fetch }).json('/x').catch((error: unknown) => error);
  expect({ outcome, stopped: state.pulled <= JSON_BOUND + 2 * MIB, cancelled: state.cancelled })
    .toEqual({ outcome: new ProviderHttpError('invalid_response', 200, null), stopped: true, cancelled });
}, 3 * LIMIT);

// The raw call, which no operation's or walk's reading of its data stands behind: an answer past its bound is no success.
test.each([['a JSON', jsonEntry(LIMIT), JSON_BOUND], ['an XML', xmlEntry(LIMIT), 10 * MIB]] as const)('R10: %s 2xx 1 byte past its bound through request() is invalid_response with its status, its read stopped within a chunk of the bound', async (_label, entry, bound) => {
  const { state, fetch } = streamed('{', bound + 1);
  const outcome = await client(entry, { token: 'k', fetch }).request('/x').catch((error: unknown) => error);
  expect({ outcome, stopped: state.pulled <= bound + MIB }).toEqual({ outcome: new ProviderHttpError('invalid_response', 200, null), stopped: true });
}, 3 * LIMIT);

test.each([['a 204 with no body', 204, null], ['a 200 with an empty body', 200, ''], ['a 200 of whitespace', 200, ' \n']] as const)('R10: %s through request() is a success with no data', async (_label, status, body) => {
  const fetch = (() => Promise.resolve(new Response(body, { status, headers: JSON_TYPE }))) as typeof globalThis.fetch;
  await expect(client(jsonEntry(LIMIT), { token: 'k', fetch }).request('/x')).resolves.toMatchObject({ status, data: undefined });
});

test("R10: a walk whose second page passes 256 MiB yields the first page's records, then is invalid_response with that page's status", async () => {
  const paged = defineProvider({ id: 'jsoned', name: 'Jsoned', auth: [{ kind: 'key' }], http: { baseUrl: BASE, timeoutMs: LIMIT },
    paging: { cursor: { kind: 'cursor', next: 'next', send: { query: 'cursor' } } },
    operations: { 'items.list': { path: '/items', paging: 'cursor', records: 'items', result: { 'next?': 'string', items: [{ id: 'string' }] } } } });
  const second = streamed('{"items":[],"pad":"', JSON_BOUND + 16 * MIB);
  const fetch = ((input: Request | string | URL) => (new URL(input instanceof Request ? input.url : input).searchParams.has('cursor')
    ? second.fetch(input) : Promise.resolve(Response.json({ items: [{ id: 'a' }, { id: 'b' }], next: 'c2' })))) as typeof globalThis.fetch;
  const seen: unknown[] = [];
  const outcome = await (async () => { for await (const item of client(paged, { token: 'k', fetch }).items.list()) seen.push(item); })().catch((error: unknown) => error);
  expect({ seen, outcome, stopped: second.state.pulled <= JSON_BOUND + 2 * MIB })
    .toEqual({ seen: [{ id: 'a' }, { id: 'b' }], outcome: new ProviderHttpError('invalid_response', 200, null), stopped: true });
}, 3 * LIMIT);
