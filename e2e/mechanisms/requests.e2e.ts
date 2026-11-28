// Requests: an answer `retry.unless` names is read whole off the socket, then reported at once, never sent again.
import type { ServerResponse } from 'node:http';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { defineProvider } from '0-integrations/catalogue';
import { client } from '0-integrations/client';
import { openWorld, type World } from '../support/world.js';

const base = 'https://api.mech.test/v1';
const mech = defineProvider({ id: 'mech', name: 'Mechanism', fields: [{ name: 'apiKey', title: 'API key', secret: true }],
  auth: [{ kind: 'key' }], http: { baseUrl: base, retry: { defaultWaitMs: 300, unless: [{ status: 429, path: 'policyName', equals: 'DAILY' }] } } });
let world: World;
beforeEach(async () => { world = await openWorld(); });
afterEach(() => world.close());

/** A 429 whose body arrives in two chunks, 200 ms apart. */
const limited = (policy: string) => (_: unknown, response: ServerResponse) => {
  response.writeHead(429, { 'content-type': 'application/json' });
  response.write('{"policyName":');
  setTimeout(() => { response.end(`"${policy}"}`); }, 200);
};

test('a daily 429 is read whole, then reported: one request at the world', async () => {
  world.serve([{ url: `${base}/items`, respond: () => Response.json({ ok: true }) }]);
  world.script(call => call.url === `${base}/items`, limited('DAILY'));
  const started = Date.now();
  await expect(client(mech, { token: 'k', fetch: world.fetch }).json('/items')).rejects.toMatchObject({ code: 'rate_limited', status: 429 });
  expect(Date.now() - started).toBeGreaterThanOrEqual(190);
  expect(world.seen).toHaveLength(1);
});

test('a secondly 429 is sent again after the declared wait', async () => {
  world.serve([{ url: `${base}/items`, respond: () => Response.json({ ok: true }) }]);
  world.script(call => call.url === `${base}/items`, limited('TEN_SECONDLY_ROLLING'));
  const started = Date.now();
  await expect(client(mech, { token: 'k', fetch: world.fetch }).json('/items')).resolves.toEqual({ ok: true });
  expect(Date.now() - started).toBeGreaterThanOrEqual(490);
  expect(world.seen).toHaveLength(2);
});
