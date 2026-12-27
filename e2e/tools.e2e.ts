import { expect, onTestFinished, test } from 'vitest';
import { signInWith } from '0-integrations/catalogue';
import { pipedrive } from '0-integrations/catalogue/pipedrive';
import { stripe } from '0-integrations/catalogue/stripe';
import { fakePipedrive } from '0-integrations/pipedrive/fake';
import { agentTools, searchTools } from '0-integrations/tools';
import { keyConnect, openApp } from './support/derive.js';
import { emulatorRefusal, holder, openEmulator } from './support/emulator.js';
import { openWorld } from './support/world.js';

const refusal = await emulatorRefusal();

test.skipIf(refusal !== undefined)('an agent\'s tools read and write an emulated Stripe account, and nothing a tool list leaves out can be run', async () => {
  const held = holder();
  onTestFinished(() => held.close(), 30_000);
  const world = await held.add(openEmulator('stripe', { stripe: { api_keys: ['sk_test_kit'], customers: ['cus_kit1', 'cus_kit2', 'cus_kit3'].map(id => ({ id, email: `${id}@example.com` })) } },
    [['https://api.stripe.com', '']]));
  // The emulator serves no GET /v1/balance, the entry's identify, so that one request is answered here.
  const app = await held.add(openApp({ ...world, fetch: (input, init) => {
    const request = new Request(input, init);
    return request.url === 'https://api.stripe.com/v1/balance' ? Promise.resolve(Response.json({})) : world.fetch(request);
  } }, [stripe]));
  const { connection = '' } = await keyConnect(app, stripe, { secretKey: 'sk_test_kit' });
  const api = await app.jobs.open(stripe, connection, app.owner);
  if (!api) throw new Error('missing connection');

  // By default an agent can only read.
  const reads = agentTools(stripe, api);
  expect(reads.map(({ kind }) => kind)).not.toContain('write');
  const [search, run] = searchTools(reads);
  const found = await search.execute({ query: 'stripe customers list' }) as { name: string }[];
  expect(found[0]?.name).toBe('stripe_customers_list');
  // A list goes a page at a time, with the cursor of each page reading the next.
  const ids: string[] = [];
  for (let cursor: string | null | undefined; cursor !== null;) {
    const page = await run.execute({ name: 'stripe_customers_list', args: { limit: 2, ...(cursor ? { cursor } : {}) } }) as { records: { id: string }[]; cursor: string | null };
    expect(page.records.length).toBeLessThanOrEqual(2);
    ids.push(...page.records.map(({ id }) => id));
    ({ cursor } = page);
  }
  expect(ids).toEqual(expect.arrayContaining(['cus_kit1', 'cus_kit2', 'cus_kit3']));
  expect(new Set(ids).size).toBe(ids.length);
  await expect(run.execute({ name: 'stripe_customers_create', args: { name: 'Blocked' } })).rejects.toThrow(new TypeError('tool_unknown: stripe_customers_create'));

  // With writes allowed, the agent creates a customer and then reads it back.
  const tools = Object.fromEntries(agentTools(stripe, api, { allow: ['read', 'write'], operations: ['customers.create', 'customers.list'] }).map(tool => [tool.name, tool]));
  expect(Object.keys(tools)).toEqual(['stripe_customers_list', 'stripe_customers_create']);
  const created = await tools.stripe_customers_create?.execute({ name: 'Made by a tool', email: 'tool@example.com' }) as { id: string };
  expect(created.id).toMatch(/^cus_/u);
  const all = await tools.stripe_customers_list?.execute({ limit: 100 }) as { records: { id: string; email?: string }[] };
  expect(all.records.find(({ id }) => id === created.id)).toMatchObject({ email: 'tool@example.com' });
}, 60_000);

test('the pair of tools finds the tools of a Pipedrive connection and runs them, a list a page at a time', async () => {
  const world = await openWorld(), pipedriveKey = signInWith(pipedrive, 'key'), app = await openApp(world, [pipedriveKey]);
  onTestFinished(async () => { await Promise.all([app.close(), world.close()]); });
  world.serve(fakePipedrive({ companyDomain: 'kit', apiToken: 'kit-token', persons: [{ id: 1, name: 'Ana Lima' }, { id: 2, name: 'Rui Costa' }], deals: [{ id: 5, title: 'Lumen renewal' }] }));
  const { connection = '' } = await keyConnect(app, pipedriveKey, { companyDomain: 'kit', apiToken: 'kit-token' });
  const api = await app.jobs.open(pipedriveKey, connection, app.owner);
  if (!api) throw new Error('missing connection');
  const [search, run] = searchTools(agentTools(pipedriveKey, api));
  const found = await search.execute({ query: 'pipedrive deals' }) as { name: string; inputSchema: { properties: object } }[];
  expect(found[0]).toMatchObject({ name: 'pipedrive_deals_list', kind: 'read' });
  expect(Object.keys(found[0]?.inputSchema.properties ?? {})).toEqual(expect.arrayContaining(['limit', 'updated_since', 'cursor']));
  expect(await run.execute({ name: 'pipedrive_deals_list', args: {} })).toEqual({ records: [{ id: 5, title: 'Lumen renewal' }], cursor: null });
  const first = await run.execute({ name: 'pipedrive_persons_list', args: { limit: 1 } }) as { records: unknown[]; cursor: string };
  expect(first.records).toEqual([{ id: 1, name: 'Ana Lima' }]);
  expect(await run.execute({ name: 'pipedrive_persons_list', args: { limit: 1, cursor: first.cursor } })).toEqual({ records: [{ id: 2, name: 'Rui Costa' }], cursor: null });
});
