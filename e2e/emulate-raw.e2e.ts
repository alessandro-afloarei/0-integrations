import { expect, onTestFinished, test } from 'vitest';
import { signInWith } from '0-integrations/catalogue';
import { stripe } from '0-integrations/catalogue/stripe';
import { client } from '0-integrations/client';
import { kitValues } from '0-integrations/testing';
import { emulatorRefusal, holder, openEmulator } from './support/emulator.js';

const refusal = await emulatorRefusal();

test.skipIf(refusal !== undefined)('a walk page keeps the fields the emulator answers and the entry does not declare', async () => {
  const one = signInWith(stripe, 'key');
  const held = holder();
  onTestFinished(() => held.close());
  const world = await held.add(openEmulator('stripe', { stripe: { api_keys: ['sk_test_kit'], customers: [{ id: 'cus_kit1', email: 'one@example.com', name: 'One' }] } },
    [['https://api.stripe.com', '']]));
  const api = client(one, { token: 'sk_test_kit', values: kitValues(one), fetch: world.fetch });
  const { value: page } = await api.walk('customers.list', { limit: 1 }).next();
  if (page === undefined) throw new Error('the walk gave no page');
  const [raw, record] = [page.raw[0] as Record<string, unknown>, page.records[0] as Record<string, unknown>];
  expect(page.raw).toHaveLength(page.records.length + page.skipped.length);
  expect(raw).toHaveProperty('object', 'customer');
  expect(record).not.toHaveProperty('object');
  expect(Object.keys(record).filter(key => !(key in raw))).toEqual([]);
});
