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
// when it opened and when it saw the client close it, and how many bytes of an answer it managed to write.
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

/** The entry's timeout, and how long after it (or after the caller's abort) a call has to end and its connection to
 * close: loopback answers in well under a millisecond, so the margin only absorbs a busy test machine. */
const TIMEOUT = 200;
const MARGIN = 150;

/** A connection that carried a request: the platform's fetch also opens a spare one, which carries none, as one it
 * closed goes. */
type Connection = { opened: number; closed: number | undefined; written: number };
const connections: Connection[] = [];
const bySocket = new WeakMap<Socket, Connection>();
let answer: (request: IncomingMessage, response: ServerResponse, connection: Connection) => void = (_request, response) => { response.end(); };
let requests = 0;
/** The requests the app's fetch below made in a case. */
const made: Request[] = [];
const server = createServer((request, response) => {
  requests++;
  const { socket } = request;
  let connection = bySocket.get(socket);
  if (connection === undefined) {
    const opened: Connection = { opened: performance.now(), closed: undefined, written: 0 };
    socket.on('close', () => { opened.closed = performance.now(); });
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
  requests = 0;
  made.length = 0;
});

const XML = { 'content-type': 'application/xml' };
/** The head and the start of a body, then nothing: the connection stays open until the client closes it. */
const stalled = (status: number) => (_request: IncomingMessage, response: ServerResponse) => {
  response.writeHead(status, XML);
  response.write('<Error><Code>NoRetry</Code>');
};
/** The head at once, then `body` in ten pieces, the last one written `ms` after the head. */
const trickled = (status: number, body: string, ms: number) => (_request: IncomingMessage, response: ServerResponse) => {
  response.writeHead(status, XML);
  const size = Math.ceil(body.length / 10);
  for (let piece = 0; piece < 10; piece++) {
    setTimeout(() => {
      if (response.destroyed) return;
      const part = body.slice(piece * size, (piece + 1) * size);
      if (piece === 9) response.end(part); else response.write(part);
    }, (ms * (piece + 1)) / 10);
  }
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
const jsonEntry = defineProvider({ id: 'jsoned', name: 'Jsoned', auth: [{ kind: 'key' }], http: { baseUrl: BASE, timeoutMs: TIMEOUT },
  operations: { 'files.download': { path: '/f', result: 'bytes' } } });

/** What a call ended with, how long after it started, and whether every connection it opened was closed by the client
 * within the margin after that. */
const run = async (call: () => Promise<unknown>) => {
  const started = performance.now();
  const outcome = await call().catch((error: unknown) => error);
  const ended = performance.now();
  await wait(MARGIN);
  return { outcome, took: ended - started, ended, closed: connections.length > 0 && connections.every(({ closed }) => closed !== undefined && closed - ended <= MARGIN) };
};
const unavailable = (status: number | null, detail: string | null = null) => new ProviderHttpError('unavailable', status, detail);

describe.each(transports)('over %s', name => {
  const fetch = TRANSPORTS[name];
  const api = (timeoutMs?: number) => client(xmlEntry(timeoutMs), { token: 'k', fetch, baseUrl: base() });

  test("R1: an XML 503 whose body completes past the timeout is unread for the retry and the answer alike: classified by its status, no detail, one request", async () => {
    answer = trickled(503, '<Error><Code>NoRetry</Code></Error>', TIMEOUT * 1.5);
    const { outcome } = await run(() => api().json('/x'));
    expect({ outcome, requests }).toEqual({ outcome: unavailable(503), requests: 1 });
  });

  test("R1: an XML 503 whose body completes within the timeout is read once, for the retry and the answer: its `unless` holds, its code the detail", async () => {
    answer = trickled(503, '<Error><Code>NoRetry</Code></Error>', TIMEOUT / 2);
    const reads = vi.spyOn(ReadableStream.prototype, 'getReader');
    const { outcome } = await run(() => api().json('/x'));
    const count = reads.mock.calls.length;
    reads.mockRestore();
    expect({ outcome, requests, reads: count }).toEqual({ outcome: unavailable(503, 'NoRetry'), requests: 1, reads: 1 });
  });

  test.each([['a 2xx', 200, 'GET'], ['a final error', 500, 'POST'], ['a retryable error', 503, 'GET']] as const)(
    'R2: a stalled XML body on %s ends as unavailable within the timeout, its connection closed by the client', async (_label, status, method) => {
      answer = stalled(status);
      const { outcome, took, closed } = await run(() => api().json('/x', { method }));
      expect({ outcome, inTime: took <= TIMEOUT + MARGIN, closed }).toEqual({ outcome: unavailable(status === 200 ? null : status), inTime: true, closed: true });
    });

  test.each([['a 2xx', 200], ['an error', 500]] as const)("R3: the caller's abort during an XML body's read on %s ends as unavailable at once, its connection closed", async (_label, status) => {
    answer = stalled(status);
    const controller = new AbortController();
    setTimeout(() => { controller.abort(); }, 50);
    const { outcome, took, closed } = await run(() => api(10_000).json('/x', { signal: controller.signal }));
    expect({ outcome, atOnce: took <= 50 + MARGIN, closed }).toEqual({ outcome: unavailable(null), atOnce: true, closed: true });
  });

  test.each([['a 2xx', 200, new ProviderHttpError('invalid_response', 200, null)], ['an error', 500, unavailable(500)]] as const)(
    'R4: an XML body past the cap on %s stops its read and closes its connection, the rest never sent', async (_label, status, expected) => {
      answer = flooded(status);
      const { outcome, closed } = await run(() => api(10_000).json('/x', { method: 'POST' }));
      const [connection] = connections;
      expect({ outcome, closed, stopped: (connection?.written ?? 0) < 32 * 1024 * 1024 }).toEqual({ outcome: expected, closed: true, stopped: true });
    });

  test('R6: a stalled JSON 2xx ends as unavailable within the timeout, its connection closed by the client', async () => {
    answer = (_request, response) => { response.writeHead(200, { 'content-type': 'application/json' }); response.write('{"a":'); };
    const { outcome, took, closed } = await run(() => client(jsonEntry, { token: 'k', fetch, baseUrl: base() }).json('/x'));
    expect({ outcome, inTime: took <= TIMEOUT + MARGIN, closed }).toEqual({ outcome: unavailable(null), inTime: true, closed: true });
  });

  test('R7: a JSON error whose body stalls ends classified by its status once the HTTP dependency stops its read, its connection closed', async () => {
    answer = (_request, response) => { response.writeHead(500, { 'content-type': 'application/json' }); response.write('{"a":'); };
    const { outcome, took, closed } = await run(() => client(jsonEntry, { token: 'k', fetch, baseUrl: base() }).json('/x', { method: 'POST' }));
    expect({ outcome, inTime: took <= 2 * TIMEOUT + MARGIN, closed }).toEqual({ outcome: unavailable(500), inTime: true, closed: true });
  });

  test.each([['a read pending', true], ['no read pending', false]] as const)("R7: a download's body the caller cancels with %s closes its connection", async (_label, pending) => {
    answer = (_request, response) => { response.writeHead(200); response.write('bytes'); };
    const { outcome } = await run(async () => {
      const download = await client(jsonEntry, { token: 'k', fetch, baseUrl: base() }).files.download();
      const reader = download.body?.getReader();
      await reader?.read();
      if (pending) void reader?.read().catch(() => undefined);
      await wait(20);
      await reader?.cancel();
      return 'cancelled';
    });
    await wait(MARGIN);
    expect({ outcome, closed: connections.length === 1 && connections.every(({ closed }) => closed !== undefined) }).toEqual({ outcome: 'cancelled', closed: true });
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
});
