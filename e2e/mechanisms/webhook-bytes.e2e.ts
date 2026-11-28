// A webhook is verified over the bytes sent, never JSON read back, within its timestamp's tolerance, and a body past
// the app's cap is not read; a delivery of many events is deduped event by event, and a numeric id that is no safe
// integer is none, never a rounded one.
import { createHmac } from 'node:crypto';
import { request as send } from 'node:http';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { defineProvider } from '0-integrations/catalogue';
import { fakeDelivery } from '0-integrations/testing';
import { deliveryId, eventIds } from '0-integrations/webhooks';
import { openApp } from '../support/derive.js';
import { loopbackFetch, openWorld, type World } from '../support/world.js';

const hooked = defineProvider({ id: 'hooked', name: 'Hooked', fields: [{ name: 'apiKey', title: 'API key', secret: true }],
  auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.hooked.test' }, webhook: { kind: 'hmac', header: 'x-sig' } });
const stamped = defineProvider({ ...hooked, id: 'stamped', webhook: { kind: 'hmac', header: 'x-sig', signed: '{timestamp}.{body}',
  timestamp: { header: 'x-ts', toleranceSeconds: 60 } } });
const batched = defineProvider({ ...hooked, id: 'batched', name: 'Batched', webhook: { kind: 'hmac', header: 'x-sig', deliveryId: { each: true, body: ['id'] } } });
const numbered = defineProvider({ ...hooked, id: 'numbered', name: 'Numbered', webhook: { kind: 'hmac', header: 'x-sig', deliveryId: { body: ['id'] } } });
const SECRET = 'kit-webhook-secret';
let world: World;
let app: Awaited<ReturnType<typeof openApp>>;
beforeEach(async () => { world = await openWorld(); app = await openApp(world, [hooked, stamped, batched, numbered], { hooked: SECRET, stamped: SECRET, batched: SECRET, numbered: SECRET }); });
afterEach(() => Promise.all([app.close(), world.close()]));

/** Posts `parts` one at a time, each after the last was written; ends early once the app answered. */
function post(url: string, headers: Record<string, string>, parts: Iterable<Buffer>) {
  return new Promise<{ status: number; body: string; sent: number }>((resolve, reject) => {
    let sent = 0;
    const outgoing = send(url, { method: 'POST', headers }, response => {
      let body = '';
      response.on('data', (chunk: Buffer) => { body += chunk.toString(); }).on('end', () => { resolve({ status: response.statusCode ?? 0, body, sent }); });
    });
    outgoing.on('error', reject);
    const iterator = parts[Symbol.iterator]();
    const next = () => {
      const part = iterator.next();
      if (part.done || outgoing.destroyed) { outgoing.end(); return; }
      sent += part.value.length;
      outgoing.write(part.value, () => { setTimeout(next, 1); });
    };
    next();
  });
}

test('a body JSON would rewrite, sent in chunks, is verified as sent', async () => {
  const raw = Buffer.from('{"b": 1,  "a":"é"}\r\n\n');
  const signature = createHmac('sha256', SECRET).update(raw).digest('hex');
  const parts = [raw.subarray(0, 5), raw.subarray(5, 12), raw.subarray(12)];
  const taken = await post(`${app.url}/webhooks/hooked`, { 'x-sig': signature, 'content-type': 'application/json' }, parts);
  expect([taken.status, taken.body]).toEqual([200, '{"duplicate":false}']);
});

test('a body over 1 MiB is 413, and the app stops reading it', async () => {
  const total = 16 * 1024 * 1024;
  const parts = Array.from({ length: total / 65536 }, () => Buffer.alloc(65536, 0x61));
  const refused = await post(`${app.url}/webhooks/hooked`, { 'x-sig': 'x' }, parts);
  expect(refused.status).toBe(413);
  expect(refused.sent).toBeLessThan(total);
});

test('a delivery signed past its tolerance is refused; one signed now is taken', async () => {
  const sent = async (at: number) => (await loopbackFetch(fakeDelivery(stamped.webhook, { url: `${app.url}/webhooks/stamped`, at }).request)).status;
  expect([await sent(Date.now() - 61_000), await sent(Date.now())]).toEqual([401, 200]);
});

test('a list of events is verified from its raw bytes, and a replay is a duplicate event by event, an event with no id never', async () => {
  const raw = Buffer.from('[{"id":"e-1","type":"a"}, {"id":12}, {"type":"no id"}]');
  const headers = { 'x-sig': createHmac('sha256', SECRET).update(raw).digest('hex'), 'content-type': 'application/json' };
  expect(eventIds(batched.webhook, { method: 'POST', url: `${app.url}/webhooks/batched`, headers: new Headers(headers), rawBody: raw })).toEqual(['e-1', '12', null]);
  const first = await post(`${app.url}/webhooks/batched`, headers, [raw.subarray(0, 9), raw.subarray(9)]);
  const again = await post(`${app.url}/webhooks/batched`, headers, [raw]);
  expect([first.status, first.body, again.status, again.body]).toEqual([200, '{"duplicate":[false,false,false]}', 200, '{"duplicate":[true,true,false]}']);
});

test('two ids past 2^53 that one number would round together are no delivery id: neither delivery is a duplicate', async () => {
  const answers = [];
  for (const raw of ['{"id":9007199254740993}', '{"id":9007199254740992}'].map(text => Buffer.from(text))) {
    const headers = { 'x-sig': createHmac('sha256', SECRET).update(raw).digest('hex'), 'content-type': 'application/json' };
    expect(deliveryId(numbered.webhook, { method: 'POST', url: `${app.url}/webhooks/numbered`, headers: new Headers(headers), rawBody: raw })).toBeNull();
    answers.push((await post(`${app.url}/webhooks/numbered`, headers, [raw])).body);
  }
  expect(answers).toEqual(['{"duplicate":false}', '{"duplicate":false}']);
});
