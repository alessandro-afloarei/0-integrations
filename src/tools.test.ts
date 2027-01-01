import { expect, test } from 'vitest';
import { defineProvider, signInWith } from './catalogue.js';
import { pipedrive } from './catalogue/pipedrive.js';
import { client } from './client.js';
import { ConnectRequired, GrantRevoked, ProviderHttpError } from './errors.js';
import { catalogueEntries } from './kit.test-support.js';
import { fakePipedrive } from './pipedrive/fake.js';
import { fakeFetch } from './testing.js';
import { agentTools, allowedTools, searchTools, type AgentTool, type ToolSchema } from './tools.js';

const desk = defineProvider({ id: 'desk', name: 'Desk', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.desk.test' },
  paging: { cursor: { kind: 'cursor', next: 'next', send: { query: 'after' } } },
  operations: {
    'tickets.list': { path: '/tickets', paging: 'cursor', records: 'items', params: { status: { in: 'query', type: 'string', enum: ['open', 'closed'], description: 'Only these.' } },
      result: { items: [{ id: 'integer', 'subject?': 'string' }], 'next?': 'string' } },
    'tickets.get': { path: '/tickets/{id}', notFound: 'null', params: { id: { in: 'path', type: 'integer', required: true } }, result: { id: 'integer', 'subject?': 'string' } },
    'notes.list': { path: '/tickets', paging: 'cursor', records: 'items', result: { items: [{ id: 'integer' }], 'next?': 'string' } },
    'tickets.search': { method: 'POST', path: '/tickets/search', kind: 'read', anyOf: [['subject'], ['requester.email']],
      params: { subject: { in: 'body', type: 'string' }, requester: { in: 'body', type: { 'email?': 'string' } } }, result: { items: [{ id: 'integer' }] } },
    'tickets.create': { method: 'POST', path: '/tickets', params: { subject: { in: 'body', type: 'string', required: true }, assignee: { in: 'body', type: 'integer', nullable: true },
      tags: { in: 'body', type: ['string'] }, source: { in: 'body', type: { channel: 'api', 'urgent?': true, 'extra?': 'unknown' } } }, result: { id: 'integer' } },
    'tickets.delete': { method: 'DELETE', path: '/tickets/{id}', params: { id: { in: 'path', type: 'integer', required: true } } },
    'tickets.attachment': { path: '/tickets/{id}/file', params: { id: { in: 'path', type: 'integer', required: true } }, result: 'bytes' },
    'query.run': { graphql: 'query { tickets { id } }', result: { data: 'unknown' } },
  } });

const named = (tools: readonly AgentTool[]) => Object.fromEntries(tools.map(tool => [tool.name, tool]));

test('an entry\'s operations become tools: reads only unless more is allowed, with the input each takes and no tool for a file', () => {
  const api = client(desk, { token: 'kit' });
  expect(agentTools(desk, api).map(({ name, kind }) => [name, kind])).toEqual([['desk_tickets_list', 'read'], ['desk_tickets_get', 'read'], ['desk_notes_list', 'read'], ['desk_tickets_search', 'read']]);
  const all = named(agentTools(desk, api, { allow: ['read', 'write', 'delete'] }));
  // A GraphQL call with no kind may change something, so it is a write.
  expect(Object.values(all).map(({ name, kind }) => [name, kind]).slice(4)).toEqual([['desk_tickets_create', 'write'], ['desk_tickets_delete', 'delete'], ['desk_query_run', 'write']]);
  expect(all.desk_tickets_list).toMatchObject({ description: 'Desk tickets.list (GET /tickets). Returns one page as { records, cursor }. Pass cursor back for the next page, until it is null.',
    inputSchema: { type: 'object', required: [], additionalProperties: false, properties: { status: { type: 'string', enum: ['open', 'closed'], description: 'Only these.' },
      cursor: { type: 'string', description: 'The cursor of the page before, for the next one.' } } } });
  expect(all.desk_tickets_search?.description).toBe('Desk tickets.search (POST /tickets/search). Give subject, or requester.email.');
  expect(all.desk_query_run?.description).toBe('Desk query.run (GraphQL).');
  expect(all.desk_tickets_create?.inputSchema).toEqual({ type: 'object', required: ['subject'], additionalProperties: false, properties: { subject: { type: 'string' },
    assignee: { anyOf: [{ type: 'integer' }, { type: 'null' }] }, tags: { type: 'array', items: { type: 'string' } },
    source: { type: 'object', required: ['channel'], additionalProperties: false, properties: { channel: { const: 'api' }, urgent: { const: true }, extra: {} } } } });

  expect(agentTools(desk, api, { allow: ['read', 'write'], operations: ['tickets.get', 'tickets.create', 'tickets.delete'] }).map(({ name }) => name)).toEqual(['desk_tickets_get', 'desk_tickets_create']);
  expect(() => agentTools(desk, api, { operations: ['tickets.gte'] })).toThrow(new TypeError('operation_unknown: tickets.gte'));
  expect(() => agentTools(desk, api, { operations: ['toString'] })).toThrow(new TypeError('operation_unknown: toString'));
});

test('a tool runs its operation with the client\'s own checks, and a list goes a page at a time', async () => {
  const sent: string[] = [];
  const { fetch } = fakeFetch([{ url: ({ origin }) => origin === 'https://api.desk.test', respond: async request => {
    const { pathname, searchParams } = new URL(request.url);
    sent.push(`${request.method} ${pathname}${request.method === 'GET' ? '' : ` ${await request.text()}`}`);
    if (pathname === '/tickets' && request.method === 'GET') {
      const after = Number(searchParams.get('after') ?? 0), open = searchParams.get('status') !== 'closed';
      if (!open) return Response.json(searchParams.has('after') ? { items: [] } : { items: [{ id: 9 }], next: 'a\uFFFDb' });
      return Response.json(after < 4 ? { items: [{ id: after + 1, subject: 'a', secret: 'not declared' }, { id: after + 2 }], ...(after < 2 ? { next: String(after + 2) } : {}) } : { items: [] });
    }
    if (pathname === '/tickets') return Response.json({ id: 9 });
    return pathname === '/tickets/7' ? Response.json({ id: 7, subject: 'Seven' }) : Response.json({}, { status: 404 });
  } }]);
  const tools = named(agentTools(desk, client(desk, { token: 'kit', fetch }), { allow: ['read', 'write', 'delete'] }));
  const run = (name: string, args: unknown) => tools[name]?.execute(args);

  expect(await run('desk_tickets_get', { id: 7 })).toEqual({ id: 7, subject: 'Seven' });
  expect(await run('desk_tickets_get', { id: 8 })).toBeNull();
  expect(await run('desk_tickets_create', { subject: 'New', tags: ['a'] })).toEqual({ id: 9 });
  expect(sent.at(-1)).toBe('POST /tickets {"subject":"New","tags":["a"]}');
  await expect(run('desk_tickets_get', {})).rejects.toThrow(new TypeError('param_missing: id'));
  await expect(run('desk_tickets_create', { subject: 'New', tag: 'a' })).rejects.toThrow(new TypeError('param_unknown: tag'));
  await expect(run('desk_tickets_get', { id: '7' })).rejects.toThrow(new TypeError('param_invalid: id'));
  await expect(run('desk_tickets_delete', { id: 3 })).rejects.toThrow(ProviderHttpError);
  for (const args of [null, 'x', [1]]) await expect(run('desk_tickets_get', args)).rejects.toThrow(new TypeError('args_invalid'));

  // A page has the records as the entry declares them, and the cursor that reads the next one.
  const first = await run('desk_tickets_list', { status: 'open' }) as { records: unknown[]; cursor: string | null };
  expect(first.records).toEqual([{ id: 1, subject: 'a' }, { id: 2 }]);
  const second = await run('desk_tickets_list', { status: 'open', cursor: first.cursor }) as typeof first;
  expect(second).toEqual({ records: [{ id: 3, subject: 'a' }, { id: 4 }], cursor: null });
  // A cursor is signed: a model cannot write one, change one, or use one from another call of agentTools.
  const [signature = '', checkpoint = ''] = (first.cursor ?? '').split(/\.(.*)/su);
  expect(JSON.parse(checkpoint)).toMatchObject({ page: '2' });
  for (const cursor of ['x', '[]', 7, {}, '{"page":"2"}', `.${checkpoint}`, `${signature}.${checkpoint.replace('"2"', '"3"')}`, `${signature}x.${checkpoint}`, `${signature}=.${checkpoint}`,
    `${signature.slice(0, -1)}!.${checkpoint}`]) {
    await expect(run('desk_tickets_list', { status: 'open', cursor })).rejects.toThrow(new TypeError('cursor_invalid'));
  }
  const [again] = agentTools(desk, client(desk, { token: 'kit', fetch }), { operations: ['tickets.list'] });
  await expect(again?.execute({ status: 'open', cursor: first.cursor })).rejects.toThrow(new TypeError('cursor_invalid'));
  // Tools built again with the same secret read on from it, as an endpoint that builds its tools for each request needs. Another secret does not.
  const keyed = (secret: string, scope = 'connection-1', entry = desk) => agentTools(entry, client(entry, { token: 'kit', fetch }), { operations: ['tickets.list'], cursorKey: { secret, scope } })[0];
  const page = await keyed('a'.repeat(32))?.execute({ status: 'open' }) as typeof first;
  expect(await keyed('a'.repeat(32))?.execute({ status: 'open', cursor: page.cursor })).toEqual({ records: [{ id: 3, subject: 'a' }, { id: 4 }], cursor: null });
  // Not with another secret, nor on another connection, nor on another entry that names its operation alike.
  for (const other of [keyed('b'.repeat(32)), keyed('a'.repeat(32), 'connection-2'), keyed('a'.repeat(32), 'connection-1', { ...desk, id: 'desk2' } as unknown as typeof desk)]) {
    await expect(other?.execute({ status: 'open', cursor: page.cursor })).rejects.toThrow(new TypeError('cursor_invalid'));
  }
  // What a missing environment variable gives is refused, however long the scope is.
  for (const secret of ['', 'a'.repeat(31), undefined as unknown as string]) expect(() => keyed(secret, 'c'.repeat(64))).toThrow(new TypeError('cursor_key_short'));
  for (const scope of ['', null as unknown as string]) expect(() => keyed('a'.repeat(32), scope)).toThrow(new TypeError('cursor_scope_missing'));
  // Nor one from another tool of the same call, though that list asks the same path.
  await expect(run('desk_notes_list', { cursor: first.cursor })).rejects.toThrow(new TypeError('cursor_invalid'));
  // A provider's cursor may hold the character that stands in for a broken one. Half a surrogate pair in its place is not the same cursor.
  const closed = await run('desk_tickets_list', { status: 'closed', cursor: null }) as typeof first;
  expect(closed.records).toEqual([{ id: 9 }]);
  await expect(run('desk_tickets_list', { status: 'closed', cursor: closed.cursor?.replace('\uFFFD', '\uD800') })).rejects.toThrow(new TypeError('cursor_invalid'));
  expect(await run('desk_tickets_list', { status: 'closed', cursor: closed.cursor })).toEqual({ records: [], cursor: null });
  // A signed cursor still has the client's own check: it reads the next page of the same call only.
  await expect(run('desk_tickets_list', { status: 'closed', cursor: first.cursor })).rejects.toThrow(new TypeError('from_invalid'));
});

test('a call that is aborted sends nothing', async () => {
  const { fetch, calls } = fakeFetch(fakePipedrive({ companyDomain: 'acme', apiToken: 'kit-token', persons: [{ id: 1 }] }));
  const key = signInWith(pipedrive, 'key');
  const [list] = agentTools(key, client(key, { token: 'kit-token', values: { companyDomain: 'acme' }, fetch }), { operations: ['persons.list'] });
  expect(await list?.execute({})).toEqual({ records: [{ id: 1 }], cursor: null });
  await expect(list?.execute({}, { signal: AbortSignal.abort() })).rejects.toThrow(ProviderHttpError);
  expect(calls).toHaveLength(1);
});

test('a call that needs a person to sign in throws with the app\'s link, before there is a connection and after the provider refused it', async () => {
  const connectUrl = 'https://app.test/integrations?provider=desk', api = client(desk, { token: 'kit' });
  const thrown = (tools: readonly AgentTool[], name: string, args: unknown = {}) => named(tools)[name]?.execute(args).catch((error: unknown) => error);
  const described = (tools: readonly AgentTool[]) => tools.map(({ name, kind, description, inputSchema }) => ({ name, kind, description, inputSchema }));

  // The tools are those of a connection, so an assistant that lists them once still has them after the person connected.
  const allow = ['read', 'write', 'delete'] as const, none = agentTools(desk, null, { allow, connectUrl });
  expect(described(none)).toEqual(described(agentTools(desk, api, { allow })));
  for (const [name, args] of [['desk_tickets_list', { cursor: 'x' }], ['desk_tickets_create', { subject: 'New' }], ['desk_tickets_delete', { id: 1 }]] as const) {
    const error = await thrown(none, name, args);
    expect(error).toBeInstanceOf(ConnectRequired);
    expect(error).toMatchObject({ message: 'connect_required', provider: 'Desk', url: connectUrl, outcome: 'not_sent' });
    expect(error).not.toHaveProperty('cause');
  }

  // What the provider answers decides once it is connected: only a refused sign-in is one the person can mend.
  const answering = (status: number) => agentTools(desk, client(desk, { token: 'kit', fetch: () => Promise.resolve(Response.json({}, { status })) }), { connectUrl });
  for (const [name, args] of [['desk_tickets_get', { id: 1 }], ['desk_tickets_list', {}]] as const) {
    expect(await thrown(answering(401), name, args)).toMatchObject({ name: 'ConnectRequired', url: connectUrl, outcome: 'refused', cause: { code: 'rejected', status: 401 } });
    for (const status of [400, 403, 422, 500]) expect(await thrown(answering(status), name, args)).toMatchObject({ name: 'ProviderHttpError', status });
  }
  const failing = (error: Error, options: { connectUrl?: string } = { connectUrl }) => agentTools(desk, client(desk, { token: () => Promise.reject(error) }), options);
  expect(await thrown(failing(new GrantRevoked(null)), 'desk_tickets_get', { id: 1 })).toMatchObject({ name: 'ConnectRequired', outcome: 'not_sent', cause: { name: 'GrantRevoked' } });
  expect(await thrown(failing(new ProviderHttpError('rejected', 400)), 'desk_tickets_get', { id: 1 })).toMatchObject({ name: 'ConnectRequired' });
  // Without a link the error is the provider's, as it always was.
  expect(await thrown(failing(new GrantRevoked(null), {}), 'desk_tickets_get', { id: 1 })).toBeInstanceOf(GrantRevoked);

  expect(() => agentTools(desk, null)).toThrow(new TypeError('connect_url_missing'));
  for (const url of ['', '/integrations', 'javascript:alert(1)']) expect(() => agentTools(desk, api, { connectUrl: url })).toThrow(new TypeError('connect_url_invalid'));
});

test('a tool is there only when every list that was made has it', async () => {
  const tools = agentTools(desk, client(desk, { token: 'kit' }), { allow: ['read', 'write', 'delete'] }), names = (...lists: Parameters<typeof allowedTools> extends [unknown, ...infer L] ? L : never) => allowedTools(tools, ...lists).map(({ name }) => name);
  const all = tools.map(({ name }) => name);
  for (const lists of [[], [null, undefined], [['*']], [['desk_*'], null]] as const) expect(names(...lists)).toEqual(all);
  expect(names(['desk_tickets_*'], ['desk_tickets_get', 'desk_tickets_delete', 'desk_notes_list', 'other_*'], undefined)).toEqual(['desk_tickets_get', 'desk_tickets_delete']);
  // An empty list is one that allows nothing, and a name is the whole of it unless it says otherwise.
  for (const lists of [[[]], [['*'], []], [['desk_tickets']], [['DESK_*']], [['toString']]] as const) expect(names(...lists)).toEqual([]);
  // What is off cannot be found or run through the pair of tools either.
  const [search, run] = searchTools(allowedTools(tools, ['desk_tickets_get']));
  expect(await search.execute({ query: 'desk delete' })).toMatchObject([{ name: 'desk_tickets_get' }]);
  await expect(run.execute({ name: 'desk_tickets_delete', args: { id: 1 } })).rejects.toThrow(new TypeError('tool_unknown: desk_tickets_delete'));
  for (const entry of ['', 'desk_*_get', '**', 'desk tickets', '.*', null as unknown as string]) expect(() => allowedTools(tools, [entry])).toThrow(TypeError);
  expect(() => allowedTools(tools, ['desk_get', 'desk get'])).toThrow(new TypeError('tool_list_invalid: "desk get"'));
});

test('two tools stand in for many: one finds tools by words, the other runs one of them, and only those', async () => {
  const calls: unknown[] = [];
  const tool = (name: string, kind: AgentTool['kind'], description: string): AgentTool => ({ name, kind, description, inputSchema: { type: 'object', properties: {} },
    execute: (args, options) => { calls.push([name, args, options]); return Promise.resolve(`${name} ran`); } });
  const tools = [tool('hubspot_contacts_list', 'read', 'HubSpot contacts.list (GET /contacts).'), tool('hubspot_deals_list', 'read', 'HubSpot deals.list (GET /deals).'),
    tool('pipedrive_persons_create', 'write', 'Pipedrive persons.create (POST /v2/persons).')];
  const [search, run] = searchTools(tools);
  expect([search.name, search.kind, run.name, run.kind]).toEqual(['search_tools', 'read', 'run_tool', 'write']);
  expect(search.description).toContain('among 3');
  // The tool that has more of the words comes first, and one with none is not listed.
  expect(await search.execute({ query: 'HubSpot deals' })).toEqual([{ name: 'hubspot_deals_list', kind: 'read', description: 'HubSpot deals.list (GET /deals).', inputSchema: { type: 'object', properties: {} } },
    { name: 'hubspot_contacts_list', kind: 'read', description: 'HubSpot contacts.list (GET /contacts).', inputSchema: { type: 'object', properties: {} } }]);
  expect(await search.execute({ query: 'invoice' })).toEqual([]);
  await expect(search.execute({})).rejects.toThrow(new TypeError('args_invalid'));

  const signal = new AbortController().signal;
  expect(await run.execute({ name: 'pipedrive_persons_create', args: { name: 'Ana' } }, { signal })).toBe('pipedrive_persons_create ran');
  expect(calls).toEqual([['pipedrive_persons_create', { name: 'Ana' }, { signal }]]);
  await expect(run.execute({ name: 'pipedrive_persons_delete', args: {} })).rejects.toThrow(new TypeError('tool_unknown: pipedrive_persons_delete'));
  await expect(run.execute('x')).rejects.toThrow(new TypeError('tool_unknown: '));
  expect(searchTools(tools.slice(0, 2))[1].kind).toBe('read');
  expect(searchTools([])[1].kind).toBe('read');
  expect(() => searchTools([...tools, tool('hubspot_deals_list', 'read', 'again')])).toThrow(new TypeError('tool_clash: hubspot_deals_list'));
  expect(() => searchTools([...tools, ...tools.slice(0, 1)])).toThrow(new TypeError('tool_clash: hubspot_contacts_list'));
});

const SCHEMA_KEYS = new Set(['type', 'description', 'enum', 'const', 'properties', 'required', 'additionalProperties', 'items', 'anyOf']);
function wellFormed(schema: ToolSchema): boolean {
  return Object.keys(schema).every(key => SCHEMA_KEYS.has(key)) && Object.values(schema.properties ?? {}).every(wellFormed)
    && (schema.required ?? []).every(name => Object.hasOwn(schema.properties ?? {}, name)) && (schema.items === undefined || wellFormed(schema.items))
    && (schema.anyOf ?? []).every(wellFormed);
}

test('every operation of the catalogue makes a tool a model can be given, apart from the ones that carry a file', async () => {
  const names = new Set<string>();
  let files = 0;
  for (const [, entry] of await catalogueEntries()) {
    const operations = Object.entries(entry.operations ?? {});
    const tools = agentTools(entry, client(entry, { token: 'kit' }), { allow: ['read', 'write', 'delete'] });
    files += operations.length - tools.length;
    for (const { name, description, inputSchema } of tools) {
      // The limits of a tool name at Anthropic and OpenAI.
      expect(name).toMatch(/^[\w-]{1,64}$/u);
      expect(names.has(name)).toBe(false);
      names.add(name);
      expect(description.length).toBeLessThan(400);
      expect(wellFormed(inputSchema)).toBe(true);
    }
    // `cursor` is the tool's own argument on a list.
    for (const [id, { paging, params }] of operations) expect([id, paging !== undefined && Object.hasOwn(params ?? {}, 'cursor')]).toEqual([id, false]);
  }
  expect(names.size).toBeGreaterThan(1900);
  expect(files).toBe(21);
});
