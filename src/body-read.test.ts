import { randomUUID } from 'node:crypto';
import { getEventListeners } from 'node:events';
import { createServer, type IncomingMessage, type RequestOptions, type ServerResponse } from 'node:http';
import type { AddressInfo, Socket } from 'node:net';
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

  test('R6: a stalled JSON 2xx ends as unavailable, its connection closed by the client', async () => {
    answer = (_request, response) => { response.writeHead(200, { 'content-type': 'application/json' }); response.write('{"a":'); };
    const { outcome, closed } = await run(() => client(jsonEntry(), { token: 'k', fetch, baseUrl: base() }).json('/x'));
    expect({ outcome, closed }).toEqual({ outcome: unavailable(null), closed: true });
  });

  test('R7: a JSON error whose body stalls ends classified by its status once the HTTP dependency stops its read, its connection closed', async () => {
    answer = (_request, response) => { response.writeHead(500, { 'content-type': 'application/json' }); response.write('{"a":'); };
    const { outcome, closed } = await run(() => client(jsonEntry(), { token: 'k', fetch, baseUrl: base() }).json('/x', { method: 'POST' }));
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
