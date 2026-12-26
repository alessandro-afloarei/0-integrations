import { expect, onTestFinished, test } from 'vitest';
import { stripe } from '0-integrations/catalogue/stripe';
import type { Client } from '0-integrations/client';
import type { ProviderHttpError } from '0-integrations/errors';
import { keyConnect, openApp, sentFor } from './support/derive.js';
import { emulatorRefusal, holder, openEmulator } from './support/emulator.js';

const refusal = await emulatorRefusal();
const SEEDED = ['cus_kit1', 'cus_kit2'];
// The emulator lists a customer of its own beside the seeded ones.
const withSeeded: unknown = expect.arrayContaining(SEEDED);

// An app on the Stripe emulator with one key connection; `open` gives a client of it that paces at the interval asked.
async function connected() {
  const held = holder();
  onTestFinished(() => held.close());
  const world = await held.add(openEmulator('stripe', { stripe: { api_keys: ['sk_test_kit'],
    customers: SEEDED.map(id => ({ id, email: `${id}@example.com` })) } }, [['https://api.stripe.com', '']]));
  // The emulator serves no GET /v1/balance, the entry's identify, so that one request is answered here.
  const app = await held.add(openApp({ ...world, fetch: (input, init) => (new Request(input, init).url === 'https://api.stripe.com/v1/balance'
    ? Promise.resolve(Response.json({})) : world.fetch(input, init)) }, [stripe]));
  const { connection: id } = await keyConnect(app, stripe, { secretKey: 'sk_test_kit' });
  if (!id) throw new Error('key connect failed');
  const open = async (minIntervalMs: number) => {
    const api = await app.jobs.open(stripe, id, app.owner, { minIntervalMs });
    if (!api) throw new Error('missing connection');
    return api;
  };
  return { open, listRequests: () => world.answered.filter(sentFor(stripe.operations['customers.list'])) };
}

async function listed(api: Client<typeof stripe>) {
  const ids: string[] = [];
  for await (const customer of api.customers.list()) ids.push(customer.id);
  return ids;
}

test.skipIf(refusal !== undefined)('clients of one connection take turns at the emulator', async () => {
  const { open, listRequests } = await connected();
  const started = performance.now();
  const clients = await Promise.all([open(100), open(100), open(100)]);
  const answers = await Promise.all(clients.map(async api => [await listed(api), await listed(api)]));
  // Six sends 100 ms apart cannot finish sooner, and a late one only helps.
  expect(performance.now() - started).toBeGreaterThanOrEqual(500);
  expect(answers.flat()).toEqual(Array(6).fill(withSeeded));
  expect(listRequests()).toHaveLength(6);
});

test.skipIf(refusal !== undefined)('a call that would wait too long is refused before it reaches the emulator', async () => {
  const { open, listRequests } = await connected();
  const [first, second] = await Promise.all([open(86_400_000), open(86_400_000)]);
  await expect(listed(first)).resolves.toEqual(withSeeded);
  const refused = listed(second);
  await expect(refused).rejects.toMatchObject({ code: 'rate_limited', status: null, detail: 'paced' });
  await expect(refused.catch((error: unknown) => (error as ProviderHttpError).retryAfterMs)).resolves.toBeGreaterThan(60_000);
  expect(listRequests()).toHaveLength(1);
});
