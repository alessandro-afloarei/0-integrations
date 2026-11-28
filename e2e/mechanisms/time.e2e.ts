// Real waits, measured at the world: a timeout, an abort, a stated wait, one past the cap, and pacing.
import type { IncomingMessage } from 'node:http';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { defineProvider, type Http } from '0-integrations/catalogue';
import { client } from '0-integrations/client';
import { openWorld, type World } from '../support/world.js';

const base = 'https://api.mech.test/v1';
const mech = (http: Omit<Http, 'baseUrl'> = {}) => defineProvider({ id: 'mech', name: 'Mechanism',
  fields: [{ name: 'apiKey', title: 'API key', secret: true }], auth: [{ kind: 'key' }], http: { baseUrl: base, ...http } });
let world: World;
beforeEach(async () => { world = await openWorld(); });
afterEach(() => world.close());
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
  expect([performance.now() - started < 1000, world.seen.length]).toEqual([true, 1]);
});

test("a caller's abort closes the socket", async () => {
  const socketClosed = held();
  const signal = AbortSignal.timeout(50);
  await expect(client(mech(), { token: 'k', fetch: world.fetch }).json('/slow', { signal })).rejects.toMatchObject({ code: 'unavailable' });
  await socketClosed();
});

test('`Retry-After: 0.2` waits 200 ms or more before the one retry, not the 1 s default', async () => {
  const at: number[] = [];
  world.serve([{ url: `${base}/limited`, respond: () => { at.push(Date.now()); return Response.json({ ok: true }); } }]);
  world.script(any, (_request, response) => { at.push(Date.now()); response.writeHead(429, { 'retry-after': '0.2' }).end(); });
  await expect(client(mech({ retry: {} }), { token: 'k', fetch: world.fetch }).json('/limited')).resolves.toEqual({ ok: true });
  const waited = (at[1] ?? 0) - (at[0] ?? 0);
  expect([waited >= 200, waited < 1000]).toEqual([true, true]);
});

test('a `Retry-After` past `maxWaitMs` is reported with its wait, never retried', async () => {
  world.script(any, (_request, response) => { response.writeHead(429, { 'retry-after': '5' }).end(); });
  await expect(client(mech({ retry: { maxWaitMs: 100 } }), { token: 'k', fetch: world.fetch }).json('/limited'))
    .rejects.toMatchObject({ code: 'rate_limited', retryAfterMs: 5000 });
  expect(world.seen).toHaveLength(1);
});

test('`minIntervalMs: 50` spaces three calls 50 ms apart, as they arrive', async () => {
  const at: number[] = [];
  world.serve([{ url: `${base}/paced`, respond: () => { at.push(performance.now()); return Response.json({}); } }]);
  const api = client(mech({ minIntervalMs: 50 }), { token: 'k', fetch: world.fetch });
  await Promise.all([api.json('/paced'), api.json('/paced'), api.json('/paced')]);
  // A millisecond or two of the first request's connection is the loopback's, not the pacing's.
  expect(at.slice(1).map((time, index) => time - (at[index] ?? 0) >= 48)).toEqual([true, true]);
});
