// Downloads: on real sockets a file's bytes reach the caller whole however slowly they arrive, and a body cut short is
// an error, never a short file.
import type { ServerResponse } from 'node:http';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { defineProvider } from '0-integrations/catalogue';
import { client } from '0-integrations/client';
import { openWorld, type World } from '../support/world.js';

const base = 'https://api.mech.test/v1';
const stored = defineProvider({ id: 'stored', name: 'Stored', fields: [{ name: 'apiKey', title: 'API key', secret: true }], auth: [{ kind: 'key' }],
  http: { baseUrl: base, timeoutMs: 100 },
  operations: { 'objects.download': { path: '/object/{path}', result: 'bytes', params: { path: { in: 'path', type: 'string', required: true, segments: true } } } } });
let world: World;
beforeEach(async () => { world = await openWorld(); });
afterEach(() => world.close());
const download = () => client(stored, { token: 'k', fetch: world.fetch }).objects.download({ path: 'reports/2026/q3.bin' });

/** Five chunks of 1 KiB, 60 ms apart: the last arrives well past the 100 ms timeout. */
const slowly = (_: unknown, response: ServerResponse) => {
  response.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': String(5 * 1024) });
  let sent = 0;
  const next = () => { response.write(Buffer.alloc(1024, sent)); sent += 1; if (sent === 5) response.end(); else setTimeout(next, 60); };
  next();
};

test('a download whose chunks arrive past timeoutMs is read whole by the caller, with its headers: one request', async () => {
  world.script(() => true, slowly);
  const answer = await download();
  const started = Date.now();
  const bytes = new Uint8Array(await answer.arrayBuffer());
  expect({ length: bytes.length, last: bytes.at(-1), slow: Date.now() - started >= 200, type: answer.headers.get('content-type') })
    .toEqual({ length: 5 * 1024, last: 4, slow: true, type: 'application/octet-stream' });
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
  const answer = await client(stored, { token: 'k', fetch: world.fetch }).objects.download({ path: 'a.bin' }, { signal: controller.signal });
  const reading = answer.arrayBuffer();
  controller.abort(new Error('stopped by the app'));
  await expect(reading).rejects.toThrow('stopped by the app');
  await expect(socketClosed).resolves.toBeUndefined();
  expect(world.seen).toHaveLength(1);
});
