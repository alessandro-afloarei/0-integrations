import { expect, onTestFinished, test } from 'vitest';
import { signInWith } from '0-integrations/catalogue';
import { close } from '0-integrations/catalogue/close';
import { stripe } from '0-integrations/catalogue/stripe';
import { rawOf } from '0-integrations/client';
import { crmRecord } from '0-integrations/crm';
import { keyConnect, openApp } from './support/derive.js';
import { emulatorRefusal, holder, openEmulator } from './support/emulator.js';
import { openWorld } from './support/world.js';

const refusal = await emulatorRefusal();

test('a customer\'s own CRM field survives a round trip: created, changed, read back and listed through a stored connection', async () => {
  const world = await openWorld(), entry = signInWith(close, 'key'), app = await openApp(world, [entry]);
  onTestFinished(async () => { await Promise.all([app.close(), world.close()]); });
  const held = new Map<string, Record<string, unknown>>();
  const save = async (id: string, request: Request) => {
    held.set(id, { id, lead_id: 'lead_1', date_created: '2026-01-01T00:00:00Z', date_updated: '2026-01-01T00:00:00Z', ...held.get(id), ...await request.json() as object });
    return Response.json({ ...held.get(id), display_name: held.get(id)?.name });
  };
  const url = 'https://api.close.com/api/v1/contact/';
  world.serve([{ method: 'GET', url: 'https://api.close.com/api/v1/me/', respond: () => Response.json({ id: 'user_1', email: 'ana@kit.test' }) },
    { method: 'POST', url, respond: request => save('cont_1', request) },
    { method: 'PUT', url: `${url}cont_1/`, respond: request => save('cont_1', request) },
    { method: 'GET', url: `${url}cont_1/`, respond: () => Response.json({ ...held.get('cont_1'), display_name: 'Ana Lima' }) },
    { method: 'GET', url, respond: () => Response.json({ data: [...held.values()].map(contact => ({ ...contact, display_name: 'Ana Lima' })), has_more: false }) }]);
  const { connection = '' } = await keyConnect(app, entry, { apiKey: 'kit-key' });
  const api = await app.jobs.open(entry, connection, app.owner);
  if (!api) throw new Error('missing connection');

  const created = await api.contacts.create({ name: 'Ana Lima' }, { extra: { 'custom.cf_tier': 'gold' } });
  expect(created).not.toHaveProperty(['custom.cf_tier']);
  expect(rawOf(created)).toMatchObject({ name: 'Ana Lima', 'custom.cf_tier': 'gold' });
  await api.contacts.update({ id: created.id, title: 'CTO' }, { extra: { 'custom.cf_tier': 'platinum' } });
  const read = await api.contacts.get({ id: created.id });
  expect(read && rawOf(read)).toMatchObject({ title: 'CTO', 'custom.cf_tier': 'platinum' });
  const listed = [];
  // The whole record is what the shared CRM shape reads.
  for await (const contact of api.contacts.list()) listed.push(crmRecord('close', 'contacts', rawOf(contact)));
  expect(listed).toMatchObject([{ id: 'cont_1', companyId: 'lead_1', raw: { title: 'CTO', 'custom.cf_tier': 'platinum' } }]);
  expect(held.get('cont_1')).toMatchObject({ name: 'Ana Lima', title: 'CTO', 'custom.cf_tier': 'platinum' });
});

test.skipIf(refusal !== undefined)('a field sent beside the declared ones is kept by an emulated Stripe account and read back', async () => {
  const held = holder();
  onTestFinished(() => held.close(), 30_000);
  const world = await held.add(openEmulator('stripe', { stripe: { api_keys: ['sk_test_kit'] } }, [['https://api.stripe.com', '']]));
  // The emulator serves no GET /v1/balance, the entry's identify, so that one request is answered here.
  const app = await held.add(openApp({ ...world, fetch: (input, init) => {
    const request = new Request(input, init);
    return request.url === 'https://api.stripe.com/v1/balance' ? Promise.resolve(Response.json({})) : world.fetch(request);
  } }, [stripe]));
  const { connection = '' } = await keyConnect(app, stripe, { secretKey: 'sk_test_kit' });
  const api = await app.jobs.open(stripe, connection, app.owner);
  if (!api) throw new Error('missing connection');
  const { id } = await api.customers.create({ name: 'Lumen' }, { extra: { 'metadata[tier]': 'gold' } });
  expect(rawOf(await api.customers.get({ id }))).toMatchObject({ id, name: 'Lumen', metadata: { tier: 'gold' } });
}, 60_000);
