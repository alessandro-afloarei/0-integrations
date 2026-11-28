// A webhook is verified over the bytes sent, never JSON read back, and a body past the app's cap is not read.
import { createHmac } from 'node:crypto';
import { request as send } from 'node:http';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { defineProvider } from '0-integrations/catalogue';
import { openApp } from '../support/derive.js';
import { openWorld, type World } from '../support/world.js';

const hooked = defineProvider({ id: 'hooked', name: 'Hooked', fields: [{ name: 'apiKey', title: 'API key', secret: true }],
  auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.hooked.test' }, webhook: { kind: 'hmac', header: 'x-sig' } });
const SECRET = 'kit-webhook-secret';
let world: World;
let app: Awaited<ReturnType<typeof openApp>>;
beforeEach(async () => { world = await openWorld(); app = await openApp(world, [hooked], { hooked: SECRET }); });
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
