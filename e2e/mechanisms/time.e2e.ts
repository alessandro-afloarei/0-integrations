// Real waits, measured at the world: a timeout, an abort, a stated wait, one past the cap; and pacing, on the engine's clock.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { defineProvider, type Http } from '0-integrations/catalogue';
import { client } from '0-integrations/client';
import { openWorld, type World } from '../support/world.js';

const base = 'https://api.mech.test/v1';
const mech = (http: Omit<Http, 'baseUrl'> = {}) => defineProvider({ id: 'mech', name: 'Mechanism',
  fields: [{ name: 'apiKey', title: 'API key', secret: true }], auth: [{ kind: 'key' }], http: { baseUrl: base, ...http } });
let world: World;
beforeEach(async () => { world = await openWorld(); });
afterEach(() => { vi.useRealTimers(); return world.close(); });
const any = () => true;
/** An answer that never comes; resolves once the caller closed the socket. */
const held = () => {
  let closed: Promise<void> = Promise.resolve();
  world.script(any, (request: IncomingMessage) => { closed = new Promise(resolve => { request.socket.on('close', () => { resolve(); }); }); });
  return () => closed;
};

test('an answer held past `timeoutMs` is `unavailable`, sent once, its socket closed', async () => {
  const socketClosed = held();
  const started = performance.now();
  await expect(client(mech({ timeoutMs: 100 }), { token: 'k', fetch: world.fetch }).json('/slow')).rejects.toMatchObject({ code: 'unavailable' });
  await socketClosed();
  expect([performance.now() - started >= 90, world.seen.length]).toEqual([true, 1]);
});

test("a client's own `timeoutMs` outlasts its entry's: an upload whose answer is held until a client on the entry's timeout gave up is answered", async () => {
  const uploading = defineProvider({ ...mech({ timeoutMs: 100 }), operations: { 'objects.create': { method: 'POST', kind: 'write', path: '/object/{path}',
    result: { Key: 'string' }, params: { path: { in: 'path', type: 'string', required: true }, file: { in: 'body', type: 'bytes', required: true } } } } });
  let patient: ServerResponse | undefined;
  let arrived: () => void = () => undefined;
  const patientArrived = new Promise<void>(resolve => { arrived = resolve; });
  const hold = (request: IncomingMessage, response: ServerResponse) => { if (request.url?.endsWith('/patient.bin') === true) { patient = response; arrived(); } };
  world.script(any, hold, hold);
  const file = new Blob(['kit-bytes']);
  const call = client(uploading, { token: 'k', fetch: world.fetch, timeoutMs: 60_000 }).objects.create({ path: 'patient.bin', file });
  // The same upload on the entry's own timeout ends first; only then, and once it has arrived, is the other answered.
  await expect(client(uploading, { token: 'k', fetch: world.fetch }).objects.create({ path: 'bounded.bin', file })).rejects.toMatchObject({ code: 'unavailable' });
  await patientArrived;
  patient?.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ Key: 'patient.bin' }));
  await expect(call).resolves.toEqual({ Key: 'patient.bin' });
  expect(world.seen.find(seen => seen.url.endsWith('/patient.bin'))?.bytes).toEqual(new TextEncoder().encode('kit-bytes'));
});

test("a caller's abort closes the socket", async () => {
  const socketClosed = held();
  const signal = AbortSignal.timeout(50);
  await expect(client(mech(), { token: 'k', fetch: world.fetch }).json('/slow', { signal })).rejects.toMatchObject({ code: 'unavailable' });
  await socketClosed();
});

test('`Retry-After: 0.2` waits 200 ms or more before the one retry', async () => {
  const at: number[] = [];
  world.serve([{ url: `${base}/limited`, respond: () => { at.push(performance.now()); return Response.json({ ok: true }); } }]);
  world.script(any, (_request, response) => { at.push(performance.now()); response.writeHead(429, { 'retry-after': '0.2' }).end(); });
  await expect(client(mech({ retry: { defaultWaitMs: 60_000 } }), { token: 'k', fetch: world.fetch }).json('/limited'))
    .resolves.toEqual({ ok: true });
  const waited = (at[1] ?? 0) - (at[0] ?? 0);
  expect(waited).toBeGreaterThanOrEqual(200);
});

test("an HTTP-date reset header a few seconds ahead: the retry is sent at or after that instant by the world's own clock", async () => {
  const reset = Math.ceil(Date.now() / 1000) * 1000 + 2000;
  const at: number[] = [];
  world.serve([{ url: `${base}/limited`, respond: () => { at.push(Date.now()); return Response.json({ ok: true }); } }]);
  world.script(any, (_request, response) => { response.writeHead(429, { 'ratelimit-reset': new Date(reset).toUTCString() }).end(); });
  await expect(client(mech({ retry: { wait: { header: 'ratelimit-reset', unit: 'httpDate' } } }), { token: 'k', fetch: world.fetch }).json('/limited'))
    .resolves.toEqual({ ok: true });
  expect([world.seen.length, (at[0] ?? 0) >= reset]).toEqual([2, true]);
});

test('a `Retry-After` past `maxWaitMs` is reported with its wait, never retried', async () => {
  world.script(any, (_request, response) => { response.writeHead(429, { 'retry-after': '5' }).end(); });
  await expect(client(mech({ retry: { maxWaitMs: 100 } }), { token: 'k', fetch: world.fetch }).json('/limited'))
    .rejects.toMatchObject({ code: 'rate_limited', retryAfterMs: 5000 });
  expect(world.seen).toHaveLength(1);
});

test('`minIntervalMs: 50` sends three calls 50 ms apart', async () => {
  // The engine's clock and timers, faked: real timers set at once may fire early (a stale loop clock) or late (load),
  // so only the clock the engine paces by shows its spacing exactly. The requests still cross the world.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  const sent: number[] = [];
  world.serve([{ url: `${base}/paced`, respond: () => Response.json({}) }]);
  const api = client(mech({ minIntervalMs: 50 }), { token: 'k', fetch: (input, init) => { sent.push(Date.now()); return world.fetch(input, init); } });
  const start = Date.now();
  const calls = Promise.all([api.json('/paced'), api.json('/paced'), api.json('/paced')]);
  await vi.advanceTimersByTimeAsync(49);
  expect(sent.map(at => at - start)).toEqual([0]);
  await vi.advanceTimersByTimeAsync(51);
  await calls;
  expect([sent.map(at => at - start), world.seen.length]).toEqual([[0, 50, 100], 3]);
});
