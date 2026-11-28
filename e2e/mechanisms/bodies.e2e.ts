// What only a real stream shows: chunks, compression, a cut body, a reset, and bodies past the caps.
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
