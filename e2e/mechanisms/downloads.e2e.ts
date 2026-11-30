// Downloads: on real sockets a file's bytes reach the caller whole however slowly they arrive, and a body cut short is
// an error, never a short file.
import type { ServerResponse } from 'node:http';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { defineProvider } from '0-integrations/catalogue';
import { client } from '0-integrations/client';
import { openWorld, type World } from '../support/world.js';

const base = 'https://api.mech.test/v1';
// Every case's budget fits a loaded machine; the slow case sets its own.
const stored = (timeoutMs = 10_000) => defineProvider({ id: 'stored', name: 'Stored', fields: [{ name: 'apiKey', title: 'API key', secret: true }], auth: [{ kind: 'key' }],
  http: { baseUrl: base, timeoutMs },
  operations: { 'objects.download': { path: '/object/{path}', result: 'bytes', params: { path: { in: 'path', type: 'string', required: true, segments: true } } } } });
let world: World;
beforeEach(async () => { world = await openWorld(); });
afterEach(() => { vi.useRealTimers(); return world.close(); });
const download = (entry = stored()) => client(entry, { token: 'k', fetch: world.fetch }).objects.download({ path: 'reports/2026/q3.bin' });

/** Five chunks of 1 KiB with their head: four at once, the last only once the test releases it. */
const held = () => {
  let release: () => void = () => undefined;
  const released = new Promise<void>(resolve => { release = resolve; });
  const answer = (_: unknown, response: ServerResponse) => {
    response.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': String(5 * 1024) });
    for (let chunk = 0; chunk < 4; chunk++) response.write(Buffer.alloc(1024, chunk));
    void released.then(() => { response.end(Buffer.alloc(1024, 4)); });
  };
  return { answer, release };
};

test('a download whose last chunk arrives past timeoutMs is read whole by the caller, with its headers: one request', async () => {
  // The head has the whole budget; the last chunk is sent only once timeoutMs has passed since the caller had the
  // answer, so a timer the engine left on the body, from the request or from the answer, has fired before it.
  const timeoutMs = 2000;
  const slowly = held();
  world.script(() => true, slowly.answer);
  const answer = await download(stored(timeoutMs));
  // The read and the hold are awaited together: a body that fails during the hold rejects this at once.
  const [body] = await Promise.all([answer.arrayBuffer(),
    new Promise(resolve => { setTimeout(resolve, timeoutMs + 100); }).then(() => { slowly.release(); })]);
  const bytes = new Uint8Array(body);
  expect({ length: bytes.length, last: bytes.at(-1), type: answer.headers.get('content-type') })
    .toEqual({ length: 5 * 1024, last: 4, type: 'application/octet-stream' });
  expect(world.seen.map(call => [call.url, call.headers.authorization])).toEqual([[`${base}/object/reports/2026/q3.bin`, 'Bearer k']]);
});

test("a download cut midway rejects the caller's read with `terminated`, never a short file: one request", async () => {
  world.script(() => true, (request, response) => {
    response.writeHead(200, { 'content-length': '4096' });
    response.write(Buffer.alloc(1024));
    setTimeout(() => request.socket.destroy(), 20);
  });
  const answer = await download();
  await expect(answer.arrayBuffer()).rejects.toThrow('terminated');
  expect(world.seen).toHaveLength(1);
});

test("the caller's signal stops a download's body after it was handed over: the read rejects with the abort, and the socket closes", async () => {
  let closed: () => void = () => undefined;
  const socketClosed = new Promise<void>(resolve => { closed = resolve; });
  world.script(() => true, (request, response) => {
    request.socket.once('close', () => { closed(); });
    response.writeHead(200, { 'content-length': String(1024 * 1024) });
    response.write(Buffer.alloc(1024));
  });
  const controller = new AbortController();
  const answer = await client(stored(), { token: 'k', fetch: world.fetch }).objects.download({ path: 'a.bin' }, { signal: controller.signal });
  const reading = answer.arrayBuffer();
  controller.abort(new Error('stopped by the app'));
  await expect(reading).rejects.toThrow('stopped by the app');
  await expect(socketClosed).resolves.toBeUndefined();
  expect(world.seen).toHaveLength(1);
});

const signedStore = defineProvider({ id: 'signed', name: 'Signed', fields: [{ name: 'region', title: 'Region' }, { name: 'accessKeyId', title: 'Access key' },
  { name: 'secretAccessKey', title: 'Secret key', secret: true }], auth: [{ kind: 'key', send: { sigv4: { accessKey: '{accessKeyId}', region: '{region}', service: 's3' } } }],
  http: { baseUrl: 'https://bucket.s3.sig.test', xml: true, retry: { limit: 1, maxWaitMs: 20 } },
  operations: { 'objects.download': { path: '/{key}', result: 'bytes', params: { key: { in: 'path', type: 'string', required: true, segments: true } } } } });

test('a signed download answered 503, then 302 to another origin: the retry is signed with a new x-amz-date, the hop carries no authorization and no x-amz-* header, and the bytes stream to the caller', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-29T12:00:00Z'));
  const bytes = new Uint8Array([0, 1, 254, 255]);
  world.script(call => call.url.startsWith('https://bucket.s3.sig.test/'),
    (_, response) => { vi.setSystemTime(Date.now() + 2000); response.writeHead(503).end(); },
    (_, response) => { response.writeHead(302, { location: 'https://files.other.test/q3.bin?sig=s' }).end(); });
  world.serve([{ url: url => url.hostname === 'files.other.test', respond: () => new Response(bytes, { headers: { 'content-type': 'application/octet-stream' } }) }]);
  const answer = await client(signedStore, { token: 'kit-good-key', values: { region: 'fr-par', accessKeyId: 'KITACCESSKEY' }, fetch: world.fetch })
    .objects.download({ key: 'reports/q3.bin' });
  expect(new Uint8Array(await answer.arrayBuffer())).toEqual(bytes);
  const signing = (headers: Record<string, string>) => Object.keys(headers).filter(name => name === 'authorization' || name.startsWith('x-amz-')).sort();
  expect(world.seen.map(call => ({ url: call.url, date: call.headers['x-amz-date'], signed: call.headers.authorization?.startsWith('AWS4-HMAC-SHA256 Credential=KITACCESSKEY/') ?? false,
    signing: signing(call.headers) }))).toEqual([
    { url: 'https://bucket.s3.sig.test/reports/q3.bin', date: '20261129T120000Z', signed: true, signing: ['authorization', 'x-amz-content-sha256', 'x-amz-date'] },
    { url: 'https://bucket.s3.sig.test/reports/q3.bin', date: '20261129T120002Z', signed: true, signing: ['authorization', 'x-amz-content-sha256', 'x-amz-date'] },
    { url: 'https://files.other.test/q3.bin?sig=s', date: undefined, signed: false, signing: [] }]);
});

const MIB = 1024 * 1024;

// Only what is still held counts: a collection before each measure leaves out the chunks read and dropped, which stay
// counted until the collector runs, as late as load pushes it. What the platform's fetch has received ahead of the
// reader is held, up to about 25 MiB on a loaded machine, whatever has been read; a body the engine buffered holds all
// 64 MiB from the first measure, and one it teed and left unread (kept until its Response is collected) all it has
// read, 48 MiB by the third.
setFlagsFromString('--expose-gc');
const collect = runInNewContext('gc') as () => void;
const heldBytes = () => { collect(); return process.memoryUsage().arrayBuffers; };
test('a 64 MiB chunked download is read through by the caller without the memory growing by its size: one request', async () => {
  const chunk = Buffer.alloc(MIB, 7);
  world.script(() => true, (_, response) => {
    response.writeHead(200, { 'content-type': 'application/octet-stream' });
    let sent = 0;
    const next = () => {
      while (sent < 64) {
        sent += 1;
        if (!response.write(chunk)) { response.once('drain', next); return; }
      }
      response.end();
    };
    next();
  });
  const start = heldBytes();
  const answer = await download();
  let peak = 0;
  let read = 0;
  const reader = answer.body?.getReader() as ReadableStreamDefaultReader<Uint8Array> | undefined;
  for (let next = await reader?.read(), measure = 16 * MIB; next !== undefined && !next.done; next = await reader?.read()) {
    read += next.value.byteLength;
    if (read >= measure) { measure += 16 * MIB; peak = Math.max(peak, heldBytes() - start); }
  }
  expect({ read: read / MIB, length: answer.headers.get('content-length'), held: peak < 48 * MIB, requests: world.seen.length })
    .toEqual({ read: 64, length: null, held: true, requests: 1 });
}, 30_000);
