// What only a real stream shows: chunks, compression, a cut body, a reset, and bodies past the caps.
import { createHash } from 'node:crypto';
import { closeSync, mkdtempSync, openAsBlob, openSync, rmSync, writeSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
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
