// What only a real stream shows: chunks, compression, a cut body, a reset, and bodies past the caps.
import { createHash } from 'node:crypto';
import { closeSync, mkdtempSync, openAsBlob, openSync, rmSync, writeSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { brotliCompressSync, deflateSync, gzipSync } from 'node:zlib';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { defineProvider } from '0-integrations/catalogue';
import { client } from '0-integrations/client';
import { exchangeCode } from '0-integrations/oauth';
import { openWorld, type World } from '../support/world.js';

const base = 'https://api.mech.test/v1';
const mech = defineProvider({ id: 'mech', name: 'Mechanism', fields: [{ name: 'apiKey', title: 'API key', secret: true }],
  auth: [{ kind: 'key' }], http: { baseUrl: base, retry: { maxWaitMs: 50 } }, errors: { detail: 'code' } });
const MIB = 1024 * 1024;
let world: World;
beforeEach(async () => { world = await openWorld(); });
afterEach(() => world.close());
const api = () => client(mech, { token: 'k', fetch: world.fetch });
const any = () => true;

test('a JSON answer in five chunks, with pauses between them, is read whole', async () => {
  world.script(any, (_request, response) => {
    response.writeHead(200, { 'content-type': 'application/json' });
    const parts = ['{"a"', ':[1,', '2,3]', ',"b":', '"é"}'];
    const next = () => { const part = parts.shift(); if (part === undefined) response.end(); else { response.write(part); setTimeout(next, 10); } };
    next();
  });
  await expect(api().json('/chunks')).resolves.toEqual({ a: [1, 2, 3], b: 'é' });
});

test.each([['gzip', gzipSync], ['deflate', deflateSync], ['br', brotliCompressSync]] as const)('a %s answer is decoded', async (encoding, compress) => {
  world.script(any, (_request, response) => { response.writeHead(200, { 'content-type': 'application/json', 'content-encoding': encoding }).end(compress('{"ok":true}')); });
  await expect(api().json('/packed')).resolves.toEqual({ ok: true });
});

test('a body cut midway is `unavailable`, sent once', async () => {
  const once = defineProvider({ ...mech, http: { baseUrl: base } });
  world.script(any, (request, response) => { response.writeHead(200, { 'content-length': '100' }); response.write('{"a":'); setTimeout(() => request.socket.destroy(), 10); });
  await expect(client(once, { token: 'k', fetch: world.fetch }).json('/cut')).rejects.toMatchObject({ code: 'unavailable' });
  expect(world.seen).toHaveLength(1);
});

test('an error body past 10 MiB is classified by its status, with no detail', async () => {
  const error = (pad: number) => (_request: unknown, response: import('node:http').ServerResponse) => {
    response.writeHead(400, { 'content-type': 'application/json' }).end(JSON.stringify({ code: 'bad_thing', pad: 'x'.repeat(pad) }));
  };
  world.script(any, error(10), error(11 * MIB));
  await expect(api().json('/small')).rejects.toMatchObject({ code: 'request_failed', detail: 'bad_thing' });
  await expect(api().json('/large')).rejects.toMatchObject({ code: 'request_failed', status: 400, detail: null });
});

// The bound, at its full size, on a real socket. Each answer is written in fresh 1 MiB chunks, each once the socket took
// the last, so `written` is what the client let in; `closed` settles when the client closes the connection.
const JSON_BOUND = 256 * MIB;
setFlagsFromString('--expose-gc');
const collect = runInNewContext('gc') as () => void;
const heldBytes = () => { collect(); return process.memoryUsage().arrayBuffers; };
const streaming = (status: number, headers: Record<string, string>, prefix: string, total: number, suffix = '') => {
  const sent = { written: 0, closed: new Promise<void>(() => undefined) };
  const respond = (request: import('node:http').IncomingMessage, response: import('node:http').ServerResponse) => {
    sent.closed = new Promise(resolve => { request.socket.once('close', () => { resolve(); }); });
    response.writeHead(status, { 'content-type': 'application/json', ...headers });
    response.write(prefix);
    const next = () => {
      if (response.destroyed) return;
      if (sent.written >= total) { response.end(suffix); return; }
      const chunk = Buffer.alloc(Math.min(MIB, total - sent.written), 0x41);
      response.write(chunk, error => { if (!error) { sent.written += chunk.length; next(); } });
    };
    next();
  };
  return { sent, respond };
};

// What is held is sampled after a collection while the call runs: a 512 MiB answer read whole holds all of it, one read
// to its bound about 256 MiB. Once its connection has closed, nothing of it is held: collected, then collected again one
// turn of the event loop later, since a collected buffer leaves the count only then, whoever held it.
test('a JSON 2xx of 512 MiB is invalid_response with its status, read no further than 256 MiB, its connection closed with the rest never sent and nothing of it held once closed: one request', async () => {
  const { sent, respond } = streaming(200, {}, '{"data":"', 2 * JSON_BOUND, '"}');
  world.script(any, respond);
  const start = heldBytes();
  let peak = 0;
  const sampler = setInterval(() => { peak = Math.max(peak, heldBytes() - start); }, 20);
  const outcome = await api().json('/huge').catch((error: unknown) => error).finally(() => { clearInterval(sampler); });
  await sent.closed;
  collect();
  await new Promise(resolve => { setImmediate(resolve); });
  const held = heldBytes() - start;
  expect(outcome).toMatchObject({ code: 'invalid_response', status: 200 });
  expect({ stopped: sent.written < JSON_BOUND + 64 * MIB, peak: peak < JSON_BOUND + 64 * MIB, held: held < 16 * MIB, requests: world.seen.length })
    .toEqual({ stopped: true, peak: true, held: true, requests: 1 });
}, 60_000);

test('a JSON 2xx one byte past 256 MiB through request() is invalid_response with its status, never a success with no data, its connection closed having sent no more than the bound and one chunk: one request', async () => {
  const { sent, respond } = streaming(200, {}, '', JSON_BOUND + 1);
  world.script(any, respond);
  const outcome = await api().request('/huge').catch((error: unknown) => error);
  await sent.closed;
  expect(outcome).toMatchObject({ code: 'invalid_response', status: 200 });
  expect({ stopped: sent.written <= JSON_BOUND + MIB, requests: world.seen.length }).toEqual({ stopped: true, requests: 1 });
}, 60_000);

test('a JSON 2xx of 100 MiB, a large file as base64 inside JSON, is read whole: one request', async () => {
  world.script(any, streaming(200, {}, '{"data":"', 100 * MIB, '"}').respond);
  const answer = await api().json('/large') as { data: string };
  expect({ length: answer.data.length, requests: world.seen.length }).toEqual({ length: 100 * MIB, requests: 1 });
}, 60_000);

test('a gzip JSON 2xx whose decoded body passes 256 MiB is invalid_response with its status, however small it is on the wire', async () => {
  const packed = gzipSync(Buffer.concat([Buffer.from('{"a":1}'), Buffer.alloc(JSON_BOUND, 0x20)]));
  world.script(any, (_request, response) => { response.writeHead(200, { 'content-type': 'application/json', 'content-encoding': 'gzip' }).end(packed); });
  await expect(api().json('/packed')).rejects.toMatchObject({ code: 'invalid_response', status: 200 });
}, 60_000);

// With no Retry-After the retry reads the body for its wait. Its 7 s, past the cap, would end the retries; read no further
// than its bound, the body states nothing, so the 429 waits the default and is retried once.
test('a 429 of 64 MiB with no Retry-After, to an entry that waits what a body states, has its body read no further than its bound, its connection closed with the rest never sent, and is retried once', async () => {
  const waits = defineProvider({ ...mech, http: { baseUrl: base, retry: { maxWaitMs: 50, wait: { path: 'wait', unit: 's' } } } });
  const { sent, respond } = streaming(429, {}, '{"wait":7,"pad":"', 64 * MIB, '"}');
  world.script(any, respond, (_request, response) => { response.writeHead(200, { 'content-type': 'application/json' }).end('{"ok":true}'); });
  const outcome = await client(waits, { token: 'k', fetch: world.fetch }).json('/limited').catch((error: unknown) => error);
  await sent.closed;
  expect({ outcome, stopped: sent.written < 32 * MIB, requests: world.seen.map(call => `${call.method} ${call.url}`) })
    .toEqual({ outcome: { ok: true }, stopped: true, requests: [`GET ${base}/limited`, `GET ${base}/limited`] });
});

test('a connection reset before the answer is retried on a read, never on a write', async () => {
  world.serve([{ url: url => url.pathname.startsWith('/v1/'), respond: () => Response.json({ ok: true }) }]);
  const reset = (request: import('node:http').IncomingMessage) => { request.socket.destroy(); };
  world.script(any, reset);
  await expect(api().json('/read')).resolves.toEqual({ ok: true });
  expect(world.seen).toHaveLength(2);
  world.script(any, reset);
  await expect(api().json('/write', { method: 'POST', json: {} })).rejects.toMatchObject({ code: 'unavailable' });
  expect(world.seen).toHaveLength(3);
});

test('an OAuth refusal past 10 MiB is classified by its status', async () => {
  const oauth = defineProvider({ id: 'mech', name: 'Mechanism', auth: [{ kind: 'oauth2', authorizeUrl: 'https://login.mech.test/authorize',
    tokenUrl: 'https://login.mech.test/token' }], scopes: { default: [] }, http: { baseUrl: base } });
  world.script(any, (_request, response) => { response.writeHead(400, { 'content-type': 'application/json' }).end(JSON.stringify({ error: 'invalid_grant', pad: 'x'.repeat(11 * MIB) })); });
  await expect(exchangeCode(oauth, { clientId: 'c', clientSecret: 's' }, { code: 'x', redirectUri: 'https://app.test/cb', codeVerifier: 'v'.repeat(43), fetch: world.fetch }))
    .rejects.toMatchObject({ code: 'rejected', status: 400, detail: null });
});

const parted = defineProvider({ ...mech, http: { baseUrl: base },
  operations: { 'files.create': { method: 'POST', path: '/files', multipart: true, result: { id: 'string' },
    params: { fileName: { in: 'form', type: 'string', required: true }, file: { in: 'form', type: 'bytes', required: true }, tags: { in: 'form', type: ['string'] } } } } });

test('a multipart body reaches a real parser with its parts in declared order, an exact length and no chunked encoding; a same-origin 307 resends the same bytes', async () => {
  // The world has read each body off its socket when the answer runs: its raw bytes are in `world.seen`.
  const arrived: { length: string | undefined; chunked: string | undefined }[] = [];
  const read = (status: number, location?: string) => (request: import('node:http').IncomingMessage, response: import('node:http').ServerResponse) => {
    arrived.push({ length: request.headers['content-length'], chunked: request.headers['transfer-encoding'] });
    response.writeHead(status, { 'content-type': 'application/json', ...(location ? { location } : {}) }).end(JSON.stringify({ id: 'f1' }));
  };
  world.script(any, read(307, `${base}/files/again`), read(200));
  const file = new File([new Uint8Array([0, 255, 1, 254])], 'scan.bin', { type: 'application/octet-stream' });
  await expect(api().files.create({ fileName: 'scan', file, tags: ['a'] })).resolves.toEqual({ id: 'f1' });
  const [first, second] = world.seen.map(call => Buffer.from(call.bytes));
  const at = (text: string | Buffer) => first?.indexOf(text) ?? -1;
  const names = ['name="fileName"', 'name="file"; filename="scan.bin"', 'name="tags"'].map(at);
  expect({ ordered: names.every((place, index) => place > (names[index - 1] ?? 0)), file: at(Buffer.from([0, 255, 1, 254])) > 0,
    length: arrived.map(one => one.length), chunked: arrived.map(one => one.chunked), same: first?.equals(second ?? Buffer.alloc(0)) })
    .toEqual({ ordered: true, file: true, length: Array(2).fill(String(first?.length)), chunked: [undefined, undefined], same: true });
  function api() { return client(parted, { token: 'k', fetch: world.fetch }); }
});

const rawly = defineProvider({ ...mech, http: { baseUrl: base },
  operations: { 'objects.create': { method: 'POST', kind: 'write', path: '/object/{path}', result: { Key: 'string' },
    params: { path: { in: 'path', type: 'string', required: true, segments: true }, file: { in: 'body', type: 'bytes', required: true } } } } });

test('a disk-backed Blob of 64 MiB is sent as the whole body with its length, and a 401 renewal sends it again whole', async () => {
  const folder = mkdtempSync(fileURLToPath(new URL('../../.bytes-test-', import.meta.url)));
  try {
    const path = join(folder, 'upload.bin');
    const fd = openSync(path, 'w');
    for (let mib = 0; mib < 64; mib++) writeSync(fd, Buffer.alloc(1024 * 1024, mib));
    closeSync(fd);
    const lengths: (string | undefined)[] = [];
    const answer = (status: number, body: unknown) => (request: import('node:http').IncomingMessage, response: import('node:http').ServerResponse) => {
      lengths.push(request.headers['content-length']);
      response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
    };
    world.script(any, answer(401, {}), answer(200, { Key: 'k' }));
    const tokens = ['k1', 'k2'];
    await expect(client(rawly, { token: () => Promise.resolve(tokens.shift() ?? 'k3'), fetch: world.fetch })
      .objects.create({ path: 'big/upload.bin', file: await openAsBlob(path) })).resolves.toEqual({ Key: 'k' });
    const digest = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
    expect({ lengths, sizes: world.seen.map(call => call.bytes.length), same: digest(world.seen[0]?.bytes ?? new Uint8Array()) === digest(world.seen[1]?.bytes ?? new Uint8Array()),
      keys: world.seen.map(call => call.headers.authorization), type: world.seen[0]?.headers['content-type'] })
      .toEqual({ lengths: Array(2).fill(String(64 * 1024 * 1024)), sizes: Array(2).fill(64 * 1024 * 1024), same: true, keys: ['Bearer k1', 'Bearer k2'], type: 'application/octet-stream' });
  } finally { rmSync(folder, { recursive: true, force: true }); }
});
