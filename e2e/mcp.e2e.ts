import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { expect, onTestFinished, test } from 'vitest';
import { signInWith } from '0-integrations/catalogue';
import { pipedrive } from '0-integrations/catalogue/pipedrive';
import { hideValues } from '0-integrations/hidden-values';
import { mcpHandler } from '0-integrations/mcp';
import { fakePipedrive } from '0-integrations/pipedrive/fake';
import { agentTools, allowedTools, searchTools } from '0-integrations/tools';
import { keyConnect, openApp } from './support/derive.js';
import { serve } from './support/serve.js';
import { loopbackFetch, openWorld } from './support/world.js';

test.each(['auto', 'legacy'] as const)('an MCP client of the %s protocol reads a user\'s Pipedrive connection through the app\'s endpoint, over HTTP', async mode => {
  const world = await openWorld(), pipedriveKey = signInWith(pipedrive, 'key'), app = await openApp(world, [pipedriveKey]);
  world.serve(fakePipedrive({ companyDomain: 'kit', apiToken: 'kit-token', persons: [1, 2, 3].map(id => ({ id, name: `Person ${String(id)}` })) }));
  const { connection = '' } = await keyConnect(app, pipedriveKey, { companyDomain: 'kit', apiToken: 'kit-token' });

  // The app's route, as an adopter writes it: who is calling, their tools, then the handler. The tools are built for each request.
  const mcp = mcpHandler({ name: 'kit-app', version: '1.0.0' });
  const route = async (request: Request) => {
    if (request.headers.get('authorization') !== 'Bearer kit-user') return new Response(null, { status: 401, headers: { 'www-authenticate': 'Bearer' } });
    const api = await app.jobs.open(pipedriveKey, connection, app.owner);
    if (!api) return new Response(null, { status: 403 });
    return mcp(request, searchTools(agentTools(pipedriveKey, api, { cursorKey: { secret: 'kit-secret-of-32-characters-or-more', scope: connection } })));
  };
  const server = await serve(route);
  onTestFinished(async () => {
    await server.close();
    await Promise.all([app.close(), world.close()]);
  });
  const url = new URL(`${server.url}/mcp`);
  const open = async (token: string) => {
    const client = new Client({ name: 'kit-client', version: '1.0.0' }, { versionNegotiation: { mode } });
    await client.connect(new StreamableHTTPClientTransport(url, { fetch: loopbackFetch, requestInit: { headers: { authorization: `Bearer ${token}` } } }));
    return client;
  };

  // A caller the app does not know gets the app's own answer, and never reaches a tool.
  await expect(open('someone-else')).rejects.toThrow();
  const client = await open('kit-user');
  expect(client.getProtocolEra()).toBe(mode === 'auto' ? 'modern' : 'legacy');
  expect((await client.listTools()).tools.map(({ name, annotations }) => [name, annotations?.readOnlyHint])).toEqual([['search_tools', true], ['run_tool', true]]);
  expect(client.getServerCapabilities()).toEqual({ tools: { listChanged: false } });
  const call = async (name: string, args: Record<string, unknown>) => {
    const { content, isError } = await client.callTool({ name, arguments: args }) as { content: { text: string }[]; isError?: boolean };
    return { answer: isError ? content[0]?.text : JSON.parse(content[0]?.text ?? 'null') as unknown };
  };
  expect(((await call('search_tools', { query: 'pipedrive persons' })).answer as { name: string }[]).map(({ name }) => name)).toContain('pipedrive_persons_list');

  // Each call is a request of its own, with tools built again, and a list still goes on from the cursor of the call before.
  const names: string[] = [];
  for (let cursor: string | null | undefined; cursor !== null;) {
    const { answer } = await call('run_tool', { name: 'pipedrive_persons_list', args: { limit: 2, ...(cursor ? { cursor } : {}) } });
    const page = answer as { records: { name: string }[]; cursor: string | null };
    names.push(...page.records.map(({ name }) => name));
    ({ cursor } = page);
  }
  expect(names).toEqual(['Person 1', 'Person 2', 'Person 3']);
  // The app gave reads only, so a write is not there to run, and a made-up cursor is refused.
  expect(await call('run_tool', { name: 'pipedrive_persons_create', args: { name: 'Blocked' } })).toEqual({ answer: 'tool_unknown: pipedrive_persons_create' });
  expect(await call('run_tool', { name: 'pipedrive_persons_list', args: { cursor: 'x.{"page":"2"}' } })).toEqual({ answer: 'cursor_invalid' });
  await client.close();
});

test.each(['auto', 'legacy'] as const)('an assistant of the %s protocol gets a link where a sign-in is missing or no longer good, and its call works once the person used it', async mode => {
  const world = await openWorld(), pipedriveKey = signInWith(pipedrive, 'key'), app = await openApp(world, [pipedriveKey]);
  const persons = [{ id: 1, name: 'Ana Lima' }], accountWith = (apiToken: string) => { world.serve(fakePipedrive({ companyDomain: 'kit', apiToken, persons })); };
  accountWith('kit-token');
  const mcp = mcpHandler({ name: 'kit-app', version: '1.0.0' }), connectUrl = `${app.url}/settings?provider=pipedrive`;
  const server = await serve(async request => {
    const [row] = await app.store.connections.list(app.owner.tenantId, app.owner.ownerId);
    const api = row ? await app.jobs.open(pipedriveKey, row.id, app.owner) : null;
    return mcp(request, agentTools(pipedriveKey, api, { operations: ['persons.list'], connectUrl }));
  });
  onTestFinished(async () => {
    await server.close();
    await Promise.all([app.close(), world.close()]);
  });
  const client = new Client({ name: 'kit-client', version: '1.0.0' }, { versionNegotiation: { mode } });
  await client.connect(new StreamableHTTPClientTransport(new URL(`${server.url}/mcp`), { fetch: loopbackFetch }));
  onTestFinished(() => client.close());
  // The assistant lists the tools once, before anything is connected, and never again.
  expect((await client.listTools()).tools.map(({ name }) => name)).toEqual(['pipedrive_persons_list']);
  const people = async () => ((await client.callTool({ name: 'pipedrive_persons_list', arguments: {} })).content as { text: string }[])[0]?.text;
  const found = JSON.stringify({ records: persons, cursor: null });

  expect(await people()).toContain(`connect_required: Pipedrive has to be connected first. Give the person this link, to sign in to it: ${connectUrl} `);
  const { connection } = await keyConnect(app, pipedriveKey, { companyDomain: 'kit', apiToken: 'kit-token' });
  expect(await people()).toBe(found);

  // Their key is replaced at the provider: the same link, and the same connection once they gave the new one.
  accountWith('kit-token-2');
  expect(await people()).toContain(connectUrl);
  expect((await app.store.connections.list(app.owner.tenantId, app.owner.ownerId)).map(({ id, status }) => [id, status])).toEqual([[connection, 'needs_reauth']]);
  expect(await keyConnect(app, pipedriveKey, { companyDomain: 'kit', apiToken: 'kit-token-2' })).toMatchObject({ status: 201, connection });
  expect(await people()).toBe(found);
});

test('an assistant never reads the fields and values the app hides, nor sends them, through the pair of tools over HTTP', async () => {
  const world = await openWorld(), pipedriveKey = signInWith(pipedrive, 'key'), app = await openApp(world, [pipedriveKey]);
  world.serve(fakePipedrive({ companyDomain: 'kit', apiToken: 'kit-token', persons: [{ id: 1, name: 'Ana Lima, card 4111 1111 1111 1111', emails: [{ value: 'ana@example.com', primary: true }], custom_fields: { salary: 4000, city: 'Porto' } }] }));
  const { connection = '' } = await keyConnect(app, pipedriveKey, { companyDomain: 'kit', apiToken: 'kit-token' });
  const mcp = mcpHandler({ name: 'kit-app', version: '1.0.0' });
  const server = await serve(async request => mcp(request, searchTools(hideValues(agentTools(pipedriveKey, await app.jobs.open(pipedriveKey, connection, app.owner), { connectUrl: `${app.url}/settings` }),
    { fields: ['salary'], values: ['card', 'email'] }))));
  onTestFinished(async () => {
    await server.close();
    await Promise.all([app.close(), world.close()]);
  });
  const client = new Client({ name: 'kit-client', version: '1.0.0' }, { versionNegotiation: { mode: 'auto' } });
  await client.connect(new StreamableHTTPClientTransport(new URL(`${server.url}/mcp`), { fetch: loopbackFetch }));
  onTestFinished(() => client.close());
  const run = async (name: string, args: Record<string, unknown>) => ((await client.callTool({ name: 'run_tool', arguments: { name, args } })).content as { text: string }[])[0]?.text ?? '';
  const listed = JSON.parse(await run('pipedrive_persons_list', {})) as unknown;
  expect(listed).toMatchObject({ records: [{ id: 1, name: 'Ana Lima, card [hidden]', emails: [{ value: '[hidden]', primary: true }], custom_fields: { salary: '[hidden]', city: 'Porto' } }], cursor: null });
  const before = world.seen.length;
  expect(await run('pipedrive_persons_search', { term: 'ana@example.com' })).toBe('value_blocked: term');
  expect(world.seen).toHaveLength(before);
});

test('a tool a customer turns off is gone from the assistant\'s next request, by list, by search and by name', async () => {
  const world = await openWorld(), pipedriveKey = signInWith(pipedrive, 'key'), app = await openApp(world, [pipedriveKey]);
  world.serve(fakePipedrive({ companyDomain: 'kit', apiToken: 'kit-token', persons: [{ id: 1, name: 'Ana Lima' }], deals: [{ id: 5, title: 'Lumen renewal' }] }));
  const { connection = '' } = await keyConnect(app, pipedriveKey, { companyDomain: 'kit', apiToken: 'kit-token' });
  // What the app keeps for the customer and for the person, who never made a list.
  const kept: { customer: string[]; person: string[] | null } = { customer: ['*'], person: null };
  const mcp = mcpHandler({ name: 'kit-app', version: '1.0.0' });
  const server = await serve(async request => {
    const tools = allowedTools(agentTools(pipedriveKey, await app.jobs.open(pipedriveKey, connection, app.owner), { connectUrl: `${app.url}/settings` }), kept.customer, kept.person);
    return mcp(request, new URL(request.url).pathname === '/pair' ? searchTools(tools) : tools);
  });
  onTestFinished(async () => {
    await server.close();
    await Promise.all([app.close(), world.close()]);
  });
  const open = async (path: string) => {
    const client = new Client({ name: 'kit-client', version: '1.0.0' }, { versionNegotiation: { mode: 'auto' } });
    await client.connect(new StreamableHTTPClientTransport(new URL(server.url + path), { fetch: loopbackFetch }));
    onTestFinished(() => client.close());
    return { names: async () => (await client.listTools()).tools.map(({ name }) => name),
      said: async (name: string, args: Record<string, unknown>) => ((await client.callTool({ name, arguments: args })).content as { text: string }[])[0]?.text ?? '' };
  };
  const all = await open('/all'), pair = await open('/pair');
  expect(await all.names()).toEqual(expect.arrayContaining(['pipedrive_persons_list', 'pipedrive_deals_list']));
  expect(await all.said('pipedrive_deals_list', {})).toContain('Lumen renewal');

  kept.customer = ['pipedrive_persons_*'];
  const before = world.seen.length;
  expect((await all.names()).every(name => name.startsWith('pipedrive_persons_'))).toBe(true);
  expect(await all.said('pipedrive_deals_list', {})).toBe('tool_unknown: pipedrive_deals_list');
  expect(await pair.said('search_tools', { query: 'deals' })).toBe('[]');
  expect(await pair.said('run_tool', { name: 'pipedrive_deals_list', args: {} })).toBe('tool_unknown: pipedrive_deals_list');
  expect(world.seen).toHaveLength(before);
  expect(await all.said('pipedrive_persons_list', {})).toContain('Ana Lima');
});
