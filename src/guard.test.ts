import { once } from 'node:events';
import type { AgentOptions } from 'node:https';
import { createRequire } from 'node:module';
import { createServer as createHttpServer, type IncomingMessage, type RequestOptions, type ServerResponse } from 'node:http';
import { createServer, type AddressInfo, type Socket } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { defineProvider } from './catalogue.js';
import { ProviderHttpError } from './errors.js';
import { blockedAddress, guardedFetch, guardedLookup } from './guard.js';
import { client } from './client.js';
import { createClient } from './http.js';
import { exchangeCode, refreshGrant, revokeGrant } from './oauth.js';

// No test here queries DNS or leaves this machine. `node:dns` answers from `answers`. `node:https` is the real one,
// through a seam in this file only, for two names: `stand-in.test` is a TLS-free stand-in over `node:http` that dials
// the local server and reports a public remote address, so fetch's behaviour can be read; `rebind.test` is real TLS
// dialling 127.0.0.1 behind the guard's lookup, as a name rebound after its check would be.
const { answers, lookup, wire } = vi.hoisted(() => {
  const answers = new Map<string, { address: string; family: number }[]>();
  const lookup = vi.fn((host: string, _options: unknown, callback: (error: Error | null, addresses?: unknown) => void) => {
    const answer = answers.get(host);
    if (answer) callback(null, answer);
    else callback(Object.assign(new Error(`getaddrinfo ENOTFOUND ${host}`), { code: 'ENOTFOUND' }));
  });
  /** The test each stand-in connection last carried a request for, by the client's local port: a request a timed-out
   * test left on the wire reaches the server late, and is then not the next test's. */
  const wire = { test: 0, ports: new Map<number | undefined, number>() };
  return { answers, lookup, wire };
});
vi.mock('node:dns', () => ({ lookup }));
vi.mock('node:https', async () => {
  const https = await vi.importActual<typeof import('node:https')>('node:https');
  const http = await vi.importActual<typeof import('node:http')>('node:http');
  return { Agent: https.Agent, request(url: URL, options: RequestOptions) {
    if (url.hostname === 'rebind.test') {
      return https.request(url, { ...options, lookup: (_host, all, callback) => {
        if (all.all === true) callback(null, [{ address: '127.0.0.1', family: 4 }]);
        else callback(null, '127.0.0.1', 4);
      } });
    }
    if (url.hostname !== 'stand-in.test') return https.request(url, options);
    const outgoing = http.request({ ...options, agent: undefined, host: '127.0.0.1', port: url.port, path: url.pathname + url.search });
    const sender = wire.test;
    outgoing.on('socket', socket => {
      Object.defineProperty(socket, 'remoteAddress', { get: () => '8.8.8.8', configurable: true });
      const mark = () => { wire.ports.set(socket.localPort, sender); };
      if (socket.localPort === undefined) socket.once('connect', mark); else mark();
    });
    return outgoing;
  } };
});

const blocked = new ProviderHttpError('request_failed', null, 'address_blocked');

/** A TCP server that must see nothing: each case counts its connections and the bytes they sent. */
const seen = { connections: 0, bytes: 0 };
const silent = createServer((socket: Socket) => { seen.connections++; socket.on('data', chunk => { seen.bytes += chunk.length; }); });
/** The stand-in's server: what each test makes it answer. */
let answer: (request: IncomingMessage, response: ServerResponse, body: string) => void = (_request, response) => { response.end(); };
let hits = 0;
/** When set, answers on a body's first chunk, before the rest is read; the rest then gets no second answer. */
let early: ((response: ServerResponse, request: IncomingMessage) => void) | undefined;
const server = createHttpServer((request, response) => {
  // A request is the test's that admitted it, with that test's handlers: one whose body ends after its test did is
  // dropped, never answered by the next test's handlers or counted in its hits.
  const generation = wire.test;
  const ours = () => {
    if (wire.test === generation) return true;
    request.socket.destroy();
    return false;
  };
  if (wire.ports.get(request.socket.remotePort) !== generation) { request.socket.destroy(); return; }
  hits++;
  const [first, last] = [early, answer];
  const chunks: Buffer[] = [];
  request.once('data', () => { if (ours()) first?.(response, request); });
  request.on('data', (chunk: Buffer) => chunks.push(chunk));
  request.on('end', () => { if (ours() && !response.writableEnded) last(request, response, Buffer.concat(chunks).toString('utf8')); });
});
let silentPort = 0;
let at = '';
beforeAll(async () => {
  silent.listen(0, '127.0.0.1');
  server.listen(0, '127.0.0.1');
  await Promise.all([once(silent, 'listening'), once(server, 'listening')]);
  silentPort = (silent.address() as AddressInfo).port;
  at = `https://stand-in.test:${String((server.address() as AddressInfo).port)}`;
});
afterAll(() => { silent.close(); server.closeAllConnections(); server.close(); });
beforeEach(() => {
  wire.test += 1;
  seen.connections = 0;
  seen.bytes = 0;
  hits = 0;
  early = undefined;
  answers.clear();
  lookup.mockClear();
});
const settled = () => new Promise(resolve => { setTimeout(resolve, 30); });

test.each([['127.0.0.1', true], ['169.254.169.254', true], ['10.1.2.3', true], ['100.100.100.200', true], ['0.0.0.0', true],
  ['255.255.255.255', true], ['::1', true], ['::', true], ['::ffff:127.0.0.1', true], ['::ffff:7f00:1', true], ['::127.0.0.1', true],
  ['fd00:ec2::254', true], ['fe80::1', true], ['64:ff9b::7f00:1', true], ['2002:7f00:1::', true], ['not-an-ip', true],
  ['8.8.8.8', false], ['1.1.1.1', false], ['2606:4700:4700::1111', false], ['2001:4860:4860::8888', false]])(
  'blockedAddress(%s) is %s', (ip, refused) => { expect(blockedAddress(ip)).toBe(refused); });

describe('guardedFetch refuses, before any connection', () => {
  test.each(['https://127.0.0.1:PORT/', 'https://localhost:PORT/', 'https://[::1]:PORT/', 'https://[::ffff:127.0.0.1]:PORT/',
    'https://2130706433:PORT/', 'https://0x7f.1:PORT/', 'http://example.test/'])('%s', async template => {
    answers.set('localhost', [{ address: '127.0.0.1', family: 4 }, { address: '::1', family: 6 }]);
    await expect(guardedFetch(template.replace('PORT', String(silentPort)))).rejects.toEqual(blocked);
    await settled();
    expect(seen.connections).toBe(0);
  });

  test('a name that resolves to a public and a private address', async () => {
    answers.set('mixed.test', [{ address: '8.8.8.8', family: 4 }, { address: '10.0.0.1', family: 4 }]);
    await expect(guardedFetch(`https://mixed.test:${String(silentPort)}/`)).rejects.toEqual(blocked);
    expect(lookup).toHaveBeenCalledOnce();
  });

  test('an already aborted signal, with its reason', async () => {
    const reason = new Error('stop');
    await expect(guardedFetch(`${at}/`, { signal: AbortSignal.abort(reason) })).rejects.toBe(reason);
    expect(hits).toBe(0);
  });
});

test('a name rebound after the lookup is refused on connect, before a byte is written, TLS hello included', async () => {
  await expect(guardedFetch(`https://rebind.test:${String(silentPort)}/secret`, { method: 'POST', body: 'token=t',
    headers: { authorization: 'Bearer t' } })).rejects.toEqual(blocked);
  await settled();
  expect(seen.connections).toBe(1);
  expect(seen.bytes).toBe(0);
});

test("a proxy the global agent follows (HTTPS_PROXY with NODE_USE_ENV_PROXY) never sees the guard's requests", async () => {
  // What `NODE_USE_ENV_PROXY=1` gives at start: a global agent with the proxy environment. The guard has its own agent.
  const proxied = { connections: 0 };
  const proxy = createServer(socket => { proxied.connections++; socket.destroy(); });
  proxy.listen(0, '127.0.0.1');
  await once(proxy, 'listening');
  const https = createRequire(import.meta.url)('node:https') as typeof import('node:https');
  const global = https.globalAgent;
  const env = { HTTPS_PROXY: `http://127.0.0.1:${String((proxy.address() as AddressInfo).port)}`, NODE_USE_ENV_PROXY: '1' };
  vi.stubEnv('HTTPS_PROXY', env.HTTPS_PROXY);
  vi.stubEnv('NODE_USE_ENV_PROXY', env.NODE_USE_ENV_PROXY);
  // `proxyEnv` (Node 22.21) is not in the installed @types/node yet.
  https.globalAgent = new https.Agent({ proxyEnv: env } as AgentOptions);
  try {
    answers.set('proxied.test', [{ address: '10.0.0.1', family: 4 }]);
    await expect(guardedFetch('https://proxied.test/')).rejects.toEqual(blocked);
    expect(lookup).toHaveBeenCalledOnce();
    await settled();
    expect(proxied.connections).toBe(0);
  } finally {
    https.globalAgent = global;
    vi.unstubAllEnvs();
    proxy.close();
  }
});

describe('guardedLookup', () => {
  const ask = (options: { all?: boolean; family?: number }) => new Promise<unknown[]>(resolve => {
    guardedLookup('host.test', options, (...result: unknown[]) => { resolve(result); });
  });

  test('passes an answer that is all public, in both forms', async () => {
    answers.set('host.test', [{ address: '8.8.8.8', family: 4 }]);
    expect(await ask({ all: true })).toEqual([null, [{ address: '8.8.8.8', family: 4 }]]);
    expect(await ask({ family: 0 })).toEqual([null, '8.8.8.8', 4]);
    expect(lookup).toHaveBeenLastCalledWith('host.test', { family: 0, all: true }, expect.any(Function));
  });

  test.each([[[{ address: '8.8.8.8', family: 4 }, { address: '10.0.0.1', family: 4 }]], [[]]])('refuses %j', async addresses => {
    answers.set('host.test', addresses);
    const [error] = await ask({ all: true });
    expect(error).toEqual(blocked);
  });

  test('passes a DNS error through as it is', async () => {
    const [error] = await ask({});
    expect(error).toMatchObject({ code: 'ENOTFOUND' });
  });
});

describe('guardedFetch is fetch for what the engine sends', () => {
  test('a URL with init: the method, the headers and a body', async () => {
    answer = (request, response, body) => {
      response.end(JSON.stringify({ method: request.method, type: request.headers['content-type'],
        length: request.headers['content-length'], key: request.headers['x-key'], body }));
    };
    const response = await guardedFetch(new URL(`${at}/echo?q=1`), { method: 'POST', headers: { 'x-key': 'k' },
      body: new URLSearchParams({ a: 'b' }) });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ method: 'POST', type: 'application/x-www-form-urlencoded;charset=UTF-8',
      length: '3', key: 'k', body: 'a=b' });
  });

  test("a caller's accept-encoding is replaced by identity, whatever its case, and every other header is sent", async () => {
    answer = (request, response) => {
      response.end(JSON.stringify({ encoding: request.headers['accept-encoding'], other: request.headers['x-other'] }));
    };
    const headers = { 'Accept-Encoding': 'gzip, br', 'x-other': '1' };
    const caller = new Request(`${at}/echo`, { headers });
    for (const response of [await guardedFetch(new URL(`${at}/echo`), { headers }), await guardedFetch(caller)]) {
      expect(await response.json()).toEqual({ encoding: 'identity', other: '1' });
    }
    expect(caller.headers.get('accept-encoding')).toBe('gzip, br');
  });

  test('a body of a stated length streams as it is read: the request reaches the server before its 64 MiB are read, with that length and no chunked encoding', async () => {
    answer = (request, response, body) => {
      response.end(JSON.stringify({ length: request.headers['content-length'], chunked: request.headers['transfer-encoding'] ?? null, bytes: Buffer.byteLength(body) }));
    };
    const MIB = 1024 * 1024;
    let pulled = 0;
    // After its first chunk, the body waits for the server to have seen the request: a guard that read it whole first
    // would wait for ever, so the race below ends it.
    const body = new ReadableStream<Uint8Array>({ async pull(controller) {
      while (pulled > 0 && hits === 0) await new Promise(resolve => { setTimeout(resolve, 5); });
      if (pulled === 64) { controller.close(); return; }
      pulled += 1;
      controller.enqueue(new Uint8Array(MIB));
    } }, { highWaterMark: 0 });
    const sent = guardedFetch(new Request(`${at}/upload`, { method: 'POST', body, duplex: 'half', headers: { 'content-length': String(64 * MIB) } }));
    const timeout = new Promise<string>(resolve => { setTimeout(() => { resolve('read whole before sending'); }, 3000); });
    const answered = await Promise.race([sent.then(response => response.json()), timeout]);
    expect(answered).toEqual({ length: String(64 * MIB), chunked: null, bytes: 64 * MIB });
  });

  test('hostile: a streamed body longer or shorter than its stated length fails as it is written, its surplus never sent on as a second request on the socket', async () => {
    const urls: string[] = [];
    answer = (request, response, body) => { urls.push(`${request.url ?? ''} ${body}`); response.end('ok'); };
    for (const bytes of [['abcd', 'GET /smuggled HTTP/1.1\r\nhost: stand-in.test\r\n\r\n'], ['ab']]) {
      const body = new Blob(bytes).stream();
      await expect(guardedFetch(new Request(`${at}/upload`, { method: 'POST', body, duplex: 'half', headers: { 'content-length': '4' } })))
        .rejects.toThrow(new TypeError('fetch failed'));
    }
    await settled();
    // The server may read the stated four bytes as the request; nothing after them reaches it.
    expect(urls.filter(url => url !== '/upload abcd')).toEqual([]);
  });

  /** A body that sends `first`, waits for the server to answer, then sends `rest` and ends. */
  const afterAnswer = (first: string, rest: string) => {
    let answered = false;
    early = response => { response.writeHead(200).end('ok'); answered = true; };
    let step = 0;
    return new ReadableStream<Uint8Array>({ async pull(controller) {
      step += 1;
      if (step === 1) { controller.enqueue(new TextEncoder().encode(first)); return; }
      while (!answered) await new Promise(resolve => { setTimeout(resolve, 5); });
      await new Promise(resolve => { setTimeout(resolve, 20); }); // the answer has reached the client
      if (rest !== '' && step === 2) { controller.enqueue(new TextEncoder().encode(rest)); return; }
      controller.close();
    } }, { highWaterMark: 0 });
  };

  test.each([['longer', 'cdef'], ['shorter', '']])(
    'hostile: a streamed body %s than its stated length fails the call even when the server answered 200 after its first chunk: one request', async (_, rest) => {
      const body = afterAnswer('ab', rest);
      await expect(guardedFetch(new Request(`${at}/upload`, { method: 'POST', body, duplex: 'half', headers: { 'content-length': '4' } })))
        .rejects.toThrow(new TypeError('fetch failed'));
      expect(hits).toBe(1);
    });

  test('a streamed body of its stated length answered 200 after its first chunk is answered once all of it was sent: one request', async () => {
    const body = afterAnswer('ab', 'cd');
    const response = await guardedFetch(new Request(`${at}/upload`, { method: 'POST', body, duplex: 'half', headers: { 'content-length': '4' } }));
    expect([response.status, await response.text(), hits]).toEqual([200, 'ok', 1]);
  });

  /** Refuses a body on its first chunk with `status` and closes the connection in stages, as RFC 9112 §9.6 describes:
   * the answer, then its write side closed, the rest read until the client closes. Node's response-finish handler calls
   * the socket's `destroySoon()` after a `connection: close` answer, which closes at once with the rest unread and
   * resets the connection; this replaces it with an orderly `end()`. Should a later Node stop calling it, the close
   * falls back to an at-once one, and these tests still pass. */
  const refuseEarly = (status: number) => (response: ServerResponse) => {
    const { socket } = response;
    if (socket) socket.destroySoon = () => { socket.end(); };
    response.writeHead(status, { connection: 'close' }).end('refused');
  };
  const MIB = 1024 * 1024;

  test.each([401, 413, 503])(
    'a non-2xx answered on a body of a stated length before its end, the connection then closed, is answered as itself: one request', async status => {
      early = refuseEarly(status);
      const response = await guardedFetch(new Request(`${at}/upload`, { method: 'POST', body: new Blob([new Uint8Array(8 * MIB)]).stream(),
        duplex: 'half', headers: { 'content-length': String(8 * MIB) } }));
      expect([response.status, hits]).toEqual([status, 1]);
    });

  test('a 401 before the end, the client writing again before it reads, the connection closed in stages, is a 401: one request', async () => {
    // Scripted byte by byte: on the body's first chunk the 401, then the close, then at once the client's next chunk.
    // A server that resets instead can lose the answer, an ordering of the platform's client and the kernel that no case here pins.
    let release: (value?: unknown) => void = () => undefined;
    const released = new Promise(resolve => { release = resolve; });
    const requests = { count: 0 };
    const refusing = createServer(socket => {
      requests.count += 1;
      socket.once('data', () => {
        socket.write('HTTP/1.1 401 Unauthorized\r\nconnection: close\r\ncontent-length: 7\r\n\r\nrefused', () => {
          socket.end(); socket.resume(); release();
        });
      });
    });
    refusing.listen(0, '127.0.0.1');
    await once(refusing, 'listening');
    let step = 0;
    const body = new ReadableStream<Uint8Array>({ async pull(controller) {
      step += 1;
      if (step === 2) await released;
      if (step === 3) { controller.close(); return; }
      controller.enqueue(new TextEncoder().encode(step === 1 ? 'ab' : 'cd'));
    } }, { highWaterMark: 0 });
    try {
      const answered = guardedFetch(new Request(`https://stand-in.test:${String((refusing.address() as AddressInfo).port)}/upload`,
        { method: 'POST', body, duplex: 'half', headers: { 'content-length': '4' } })).then(response => response.status, (error: unknown) => (error as Error).message);
      expect([await answered, requests.count]).toEqual([401, 1]);
    } finally { refusing.close(); }
  });

  // The server answers 413 whole on the request's first bytes and reads no more of it, so the upload stays unwritten:
  // Node writes no more of an upload once a whole answer has arrived. After the caller let go, the server reads again,
  // and a connection the client closed ends at once; one still open would take the rest of the upload instead.
  test.each([
    ['of a stated length', 'read whole, its end not yet seen, then cancelled'],
    ['of a stated length', 'read to its end'],
    ['read before it is sent', 'read whole, its end not yet seen, then cancelled'],
    ['read before it is sent', 'read to its end'],
  ] as const)('an upload %s answered 413 whole before its end, the answer %s, closes its connection and cancels its source', async (upload, read) => {
    let refused: Socket | undefined;
    const refusing = createServer(socket => {
      socket.once('data', () => { socket.write('HTTP/1.1 413 Too Large\r\ncontent-length: 7\r\n\r\nrefused'); socket.pause(); refused = socket; });
    });
    refusing.listen(0, '127.0.0.1');
    await once(refusing, 'listening');
    const sized = upload === 'of a stated length';
    let pulled = 0;
    let cancelled = false;
    const body = sized ? new ReadableStream<Uint8Array>({
      pull(controller) { if (pulled++ === 1024) controller.close(); else controller.enqueue(new Uint8Array(64 * 1024)); },
      cancel() { cancelled = true; },
    }) : new Uint8Array(16 * MIB);
    try {
      const response = await guardedFetch(new Request(`https://stand-in.test:${String((refusing.address() as AddressInfo).port)}/upload`,
        { method: 'POST', body, duplex: 'half', ...(sized ? { headers: { 'content-length': String(64 * MIB) } } : {}) }));
      await settled(); // the whole answer has arrived
      const reader = response.body?.getReader();
      let text = '';
      while (text.length < 7) text += Buffer.from((await reader?.read())?.value ?? []).toString();
      if (read === 'read to its end') expect((await reader?.read())?.done).toBe(true);
      else { await settled(); await reader?.cancel(); }
      await settled();
      const closing = new Promise(resolve => { refused?.once('close', () => { resolve('closed'); }); });
      refused?.resume();
      const outcome = await Promise.race([closing, new Promise(resolve => { setTimeout(() => { resolve('open'); }, 500); })]);
      expect({ status: response.status, text, outcome, sourceCancelled: cancelled }).toEqual({ status: 413, text: 'refused', outcome: 'closed', sourceCancelled: sized });
    } finally {
      refused?.destroy();
      refusing.close();
    }
  });

  test('a Request, as ky sends one, with a JSON body', async () => {
    answer = (request, response, body) => { response.end(`${request.method ?? ''} ${request.url ?? ''} ${body}`); };
    const response = await guardedFetch(new Request(`${at}/items`, { method: 'PUT', body: JSON.stringify({ a: 1 }) }));
    expect(await response.text()).toBe('PUT /items {"a":1}');
  });

  test('a redirect is answered, never followed', async () => {
    answer = (_request, response) => { response.writeHead(307, { location: '/next' }).end(); };
    const response = await guardedFetch(`${at}/first`, { redirect: 'manual' });
    expect([response.status, response.headers.get('location'), hits]).toEqual([307, '/next', 1]);
  });

  test('repeated headers are appended; a 204, a 304 and a HEAD answer no body', async () => {
    answer = (_request, response) => { response.writeHead(200, [['x-many', 'a'], ['x-many', 'b']]).end('x'); };
    expect((await guardedFetch(`${at}/`)).headers.get('x-many')).toBe('a, b');
    for (const [method, status] of [['GET', 204], ['GET', 304], ['HEAD', 200]] as const) {
      answer = (_request, response) => { response.writeHead(status).end(); };
      expect((await guardedFetch(`${at}/`, { method })).body).toBeNull();
    }
  });

  test('the body streams: the answer arrives before its body ends', async () => {
    let finish = () => undefined as unknown;
    answer = (_request, response) => { response.write('first'); finish = () => response.end('last'); };
    const response = await guardedFetch(`${at}/stream`);
    const reader = response.body?.getReader();
    expect(Buffer.from((await reader?.read())?.value ?? []).toString()).toBe('first');
    finish();
    expect(Buffer.from((await reader?.read())?.value ?? []).toString()).toBe('last');
    expect((await reader?.read())?.done).toBe(true);
  });

  test("the caller's signal aborts a pending request and a body being read", async () => {
    answer = () => undefined;
    const waiting = new AbortController();
    const pending = guardedFetch(`${at}/hang`, { signal: waiting.signal });
    await vi.waitFor(() => { expect(hits).toBe(1); });
    waiting.abort(new Error('caller'));
    await expect(pending).rejects.toThrow('caller');

    answer = (_request, response) => { response.write('first'); };
    const reading = new AbortController();
    const response = await guardedFetch(`${at}/half`, { signal: reading.signal });
    const reader = response.body?.getReader();
    await reader?.read();
    reading.abort();
    await expect(reader?.read()).rejects.toMatchObject({ name: 'AbortError' });
  });

  test('a body dropped midway fails as the global fetch does: terminated', async () => {
    answer = (_request, response) => { response.write('{"a":'); setTimeout(() => response.socket?.resetAndDestroy(), 10); };
    const response = await guardedFetch(`${at}/half`);
    await expect(response.text()).rejects.toThrow(new TypeError('terminated'));
  });

  test('a failed connection is fetch failed, as the global fetch says', async () => {
    const closed = createServer();
    closed.listen(0, '127.0.0.1');
    await once(closed, 'listening');
    const port = (closed.address() as AddressInfo).port;
    closed.close();
    const error = await guardedFetch(`https://stand-in.test:${String(port)}/`).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(TypeError);
    expect((error as Error).message).toBe('fetch failed');
  });

  describe('through the engine', () => {
    // Every case's budget fits a loaded machine sending megabytes; the hanging case sets its own short one.
    const standIn = () => defineProvider({ id: 'standin', name: 'Stand-in', auth: [{ kind: 'key' }],
      fields: [{ name: 'apiKey', title: 'API key', secret: true }], http: { baseUrl: at, timeoutMs: 10_000, retry: {} } });

    test('a read, a JSON write and a same-origin redirect', async () => {
      answer = (request, response, body) => {
        if (request.url === '/old') response.writeHead(308, { location: '/new' }).end();
        else response.writeHead(200, { 'content-type': 'application/json' })
          .end(JSON.stringify({ url: request.url, body, auth: request.headers.authorization }));
      };
      const http = createClient(standIn(), { token: () => Promise.resolve('t'), fetch: guardedFetch });
      expect(await http.json('/old')).toEqual({ url: '/new', body: '', auth: 'Bearer t' });
      expect(await http.json('/w', { method: 'POST', json: { a: 1 } })).toEqual({ url: '/w', body: '{"a":1}', auth: 'Bearer t' });
    });

    test('a body dropped midway is unavailable; the body is read after the retry loop, so it is sent once', async () => {
      answer = (_request, response) => {
        response.writeHead(200, { 'content-type': 'application/json' }).write('{"a":');
        setTimeout(() => response.socket?.resetAndDestroy(), 10);
      };
      const http = createClient(standIn(), { token: () => Promise.resolve('t'), fetch: guardedFetch });
      await expect(http.json('/half')).rejects.toEqual(new ProviderHttpError('unavailable', null));
      expect(hits).toBe(1);
    });

    test('the entry timeout aborts a hanging request as unavailable', async () => {
      answer = () => undefined;
      const http = createClient(defineProvider({ ...standIn(), http: { baseUrl: at, timeoutMs: 200, retry: {} } }), { token: () => Promise.resolve('t'), fetch: guardedFetch });
      await expect(http.json('/hang', { method: 'POST' })).rejects.toEqual(new ProviderHttpError('unavailable', null));
    });

    test("a file's body under an app's or a call's own transfer-encoding reaches the wire with its stated length alone: one token read, one request each", async () => {
      answer = (request, response, body) => {
        response.writeHead(200, { 'content-type': 'application/json' })
          .end(JSON.stringify({ length: request.headers['content-length'] ?? null, chunked: request.headers['transfer-encoding'] ?? null, bytes: Buffer.byteLength(body) }));
      };
      const reads = { token: 0 };
      const http = createClient(standIn(), { token: () => { reads.token += 1; return Promise.resolve('t'); }, fetch: guardedFetch, headers: { 'Transfer-Encoding': 'chunked' } });
      const raw = (await http.request('/up', { method: 'POST', file: new Blob(['kit-bytes']), headers: { 'transfer-encoding': 'gzip, chunked' } })).data;
      const parts = (await http.request('/up', { method: 'POST', parts: [['file', new Blob(['kit-bytes'])]] })).data;
      const wire = [raw, parts].map(seen => seen as { length: string | null; chunked: string | null; bytes: number })
        .map(({ length, chunked, bytes }) => ({ length: length === String(bytes), chunked }));
      expect({ ...reads, hits, raw, wire }).toEqual({ token: 1, hits: 2, raw: { length: '9', chunked: null, bytes: 9 },
        wire: [{ length: true, chunked: null }, { length: true, chunked: null }] });
    });

    test("an upload answered 401 before its end, the connection then closed, renews the token and sends the same bytes again: two token reads, two requests", async () => {
      const entry = defineProvider({ ...standIn(), operations: { 'objects.create': { method: 'POST', kind: 'write', path: '/up/{name}', result: { id: 'string' },
        params: { name: { in: 'path', type: 'string', required: true }, file: { in: 'body', type: 'bytes', required: true } } } } });
      const reads: (string | undefined)[] = [];
      const token = (rejected?: string) => { reads.push(rejected); return Promise.resolve(rejected === undefined ? 'stale' : 'fresh'); };
      early = (response, request) => { if (request.headers.authorization === 'Bearer stale') refuseEarly(401)(response); };
      answer = (request, response, body) => {
        response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ id: `${request.headers.authorization ?? ''} ${String(body === '\x07'.repeat(8 * MIB))}` }));
      };
      const bytes = new Uint8Array(8 * MIB).fill(7);
      const created = await client(entry, { token, fetch: guardedFetch }).objects.create({ name: 'a.bin', file: new Blob([bytes]) });
      expect({ created, reads, hits }).toEqual({ created: { id: 'Bearer fresh true' }, reads: [undefined, 'stale'], hits: 2 });
    }, 30_000);

    test('an address_blocked refusal passes through unchanged and is never retried, on a read with retry', async () => {
      const fetch = vi.fn(guardedFetch);
      const entry = defineProvider({ ...standIn(), http: { baseUrl: 'https://127.0.0.1', retry: {} } });
      const http = createClient(entry, { token: () => Promise.resolve('t'), fetch });
      const error = await http.json('/x').catch((caught: unknown) => caught);
      expect(error).toBeInstanceOf(ProviderHttpError);
      expect(error).toEqual(blocked);
      expect(fetch).toHaveBeenCalledOnce();
    });
  });
});

test("an OAuth 2 exchange, refresh and revoke on a typed host go through the guard when the app passes no fetch: a name resolving to a private address is refused", async () => {
  const typed = defineProvider({ id: 'typed', name: 'Typed', fields: [{ name: 'host', title: 'Host' }],
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://{host}/oauth/authorize', tokenUrl: 'https://{host}/oauth/access_token' }],
    scopes: { default: [] }, revoke: { url: 'https://{host}/oauth/revoke', token: ['refresh'] }, http: { baseUrl: 'https://{host}/api/v4', host: '*' } });
  answers.set('chat.k.test', [{ address: '10.0.0.1', family: 4 }]);
  // The global fetch would reach the name unchecked: it must never be the one used.
  const unguarded = vi.fn<typeof fetch>();
  vi.stubGlobal('fetch', unguarded);
  try {
    const client = { clientId: 'id', clientSecret: 'private-client-secret' };
    await expect(exchangeCode(typed, client, { code: 'c', redirectUri: 'https://app.test/cb', codeVerifier: 'v'.repeat(43),
      values: { host: 'chat.k.test' } })).rejects.toEqual(blocked);
    await expect(refreshGrant(typed, client, 'r', { values: { host: 'chat.k.test' } })).rejects.toEqual(blocked);
    await expect(revokeGrant(typed, { refreshToken: 'r', client, values: { host: 'chat.k.test' } })).rejects.toEqual(blocked);
  } finally { vi.unstubAllGlobals(); }
  expect(unguarded).not.toHaveBeenCalled();
  expect(lookup.mock.calls.map(([host]) => host)).toEqual(['chat.k.test', 'chat.k.test', 'chat.k.test']);
  expect(seen.bytes).toBe(0);
});

test("an OAuth 2 request revoke on a typed host goes through the guard when the app passes no fetch", async () => {
  const typed = defineProvider({ id: 'typed', name: 'Typed', fields: [{ name: 'host', title: 'Host' }],
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://{host}/oauth/authorize', tokenUrl: 'https://{host}/oauth/access_token' }],
    scopes: { default: [] }, revoke: { request: { method: 'POST', path: '/oauth/revoke' } }, http: { baseUrl: 'https://{host}/api/v4', host: '*' } });
  answers.set('chat.k.test', [{ address: '10.0.0.1', family: 4 }]);
  const unguarded = vi.fn<typeof fetch>();
  vi.stubGlobal('fetch', unguarded);
  try {
    await expect(revokeGrant(typed, { accessToken: 'a', values: { host: 'chat.k.test' } })).rejects.toEqual(blocked);
  } finally { vi.unstubAllGlobals(); }
  expect(unguarded).not.toHaveBeenCalled();
  expect(lookup.mock.calls.map(([host]) => host)).toEqual(['chat.k.test']);
  expect(seen.bytes).toBe(0);
});

describe("a download's hop to another origin", () => {
  const drive = defineProvider({ id: 'drive', name: 'Drive', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.drive.test' },
    operations: { 'items.download': { path: '/items/1/content', result: 'bytes' } } });
  /** The provider answers a 302 to `meta.test`, a name the stubbed resolver answers with the cloud metadata address. */
  const provider = () => {
    const sent: string[] = [];
    const fetch = vi.fn<typeof globalThis.fetch>((input) => {
      const url = new Request(input).url;
      sent.push(url);
      return Promise.resolve(url.startsWith('https://api.drive.test/') ? new Response(null, { status: 302, headers: { location: 'https://meta.test/latest/' } }) : new Response('bytes'));
    });
    return { sent, fetch };
  };
  const counted = () => { const reads = { token: 0 }; return { reads, token: () => { reads.token += 1; return Promise.resolve('tok'); } }; };

  test('hostile: with no fetch of its own, the hop goes through the address guard: a name resolving to 169.254.169.254 is address_blocked, never dialled: one token read, one request', async () => {
    answers.set('meta.test', [{ address: '169.254.169.254', family: 4 }]);
    const { sent, fetch } = provider();
    const { reads, token } = counted();
    vi.stubGlobal('fetch', fetch);
    try {
      await expect(client(drive, { token }).items.download({})).rejects.toEqual(blocked);
    } finally { vi.unstubAllGlobals(); }
    expect({ ...reads, sent, looked: lookup.mock.calls.map(([host]) => host), bytes: seen.bytes })
      .toEqual({ token: 1, sent: ['https://api.drive.test/items/1/content'], looked: ['meta.test'], bytes: 0 });
  });

  test("with the app's own fetch, the hop to a name is the app's to send, never looked up here: one token read, two requests", async () => {
    answers.set('meta.test', [{ address: '169.254.169.254', family: 4 }]);
    const { sent, fetch } = provider();
    const { reads, token } = counted();
    await expect((await client(drive, { token, fetch }).items.download({})).text()).resolves.toBe('bytes');
    expect({ ...reads, sent, looked: lookup.mock.calls.length }).toEqual({ token: 1, sent: ['https://api.drive.test/items/1/content', 'https://meta.test/latest/'], looked: 0 });
  });
});
