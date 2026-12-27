import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { expect, test } from 'vitest';
import { pipedrive } from './catalogue/pipedrive.js';
import { signInWith } from './catalogue.js';
import { client } from './client.js';
import { mcpHandler } from './mcp.js';
import { fakePipedrive } from './pipedrive/fake.js';
import { fakeFetch } from './testing.js';
import { agentTools, searchTools, type AgentTool } from './tools.js';

const tool = (name: string, kind: AgentTool['kind'], execute: AgentTool['execute']): AgentTool => ({ name, kind, description: `${name}.`, execute,
  inputSchema: { type: 'object', properties: { id: { type: 'integer' } }, required: [], additionalProperties: false } });

// The official client, with every request answered by the handler in this process: the URL is never dialed.
async function connect(handle: ReturnType<typeof mcpHandler>, tools: () => readonly AgentTool[], mode: 'auto' | 'legacy') {
  const sent: Request[] = [];
  const mcp = new Client({ name: 'kit', version: '1.0.0' }, { versionNegotiation: { mode } });
  await mcp.connect(new StreamableHTTPClientTransport(new URL('http://mcp.test/mcp'), { fetch: (url, init) => {
    const request = new Request(url, init);
    sent.push(request.clone());
    return handle(request, tools());
  } }));
  return { mcp, sent };
}

test.each(['auto', 'legacy'] as const)('a client of the %s protocol lists the tools given for its request and calls them', async mode => {
  const errors: unknown[] = [], signals: (AbortSignal | undefined)[] = [];
  const handle = mcpHandler({ name: 'acme', version: '2.0.0', onError: (error, name) => { errors.push([name, error]); } });
  let tools = [tool('acme_tickets_get', 'read', (args, options) => { signals.push(options?.signal); return Promise.resolve({ got: args }); }),
    tool('acme_tickets_delete', 'delete', () => Promise.resolve(undefined)),
    tool('acme_tickets_create', 'write', () => Promise.reject(new TypeError('param_missing: subject'))),
    tool('acme_broken', 'read', () => Promise.reject(new Error('connect ECONNREFUSED 10.0.0.7:5432 password=hunter2')))];
  const { mcp } = await connect(handle, () => tools, mode);
  expect(mcp.getProtocolEra()).toBe(mode === 'auto' ? 'modern' : 'legacy');
  expect(mcp.getServerVersion()).toMatchObject({ name: 'acme', version: '2.0.0' });

  expect((await mcp.listTools()).tools).toEqual([
    { name: 'acme_tickets_get', description: 'acme_tickets_get.', inputSchema: tools[0]?.inputSchema, annotations: { readOnlyHint: true, destructiveHint: false } },
    { name: 'acme_tickets_delete', description: 'acme_tickets_delete.', inputSchema: tools[0]?.inputSchema, annotations: { readOnlyHint: false, destructiveHint: true } },
    { name: 'acme_tickets_create', description: 'acme_tickets_create.', inputSchema: tools[0]?.inputSchema, annotations: { readOnlyHint: false, destructiveHint: false } },
    { name: 'acme_broken', description: 'acme_broken.', inputSchema: tools[0]?.inputSchema, annotations: { readOnlyHint: true, destructiveHint: false } }]);

  // A result is the JSON of what the tool resolved to, and a tool gets the signal of its request.
  expect(await mcp.callTool({ name: 'acme_tickets_get', arguments: { id: 7 } })).toMatchObject({ content: [{ type: 'text', text: '{"got":{"id":7}}' }] });
  expect(signals).toEqual([expect.any(AbortSignal)]);
  expect(await mcp.callTool({ name: 'acme_tickets_delete', arguments: {} })).toMatchObject({ content: [{ type: 'text', text: 'null' }] });
  expect(errors).toEqual([]);

  // What a tool throws reaches the client as its code, a failure that is not the library's as `tool_failed`, and both reach onError whole.
  expect(await mcp.callTool({ name: 'acme_tickets_create', arguments: {} })).toMatchObject({ isError: true, content: [{ type: 'text', text: 'param_missing: subject' }] });
  expect(await mcp.callTool({ name: 'acme_broken', arguments: {} })).toMatchObject({ isError: true, content: [{ type: 'text', text: 'tool_failed' }] });
  expect(await mcp.callTool({ name: 'acme_tickets_update', arguments: {} })).toMatchObject({ isError: true, content: [{ type: 'text', text: 'tool_unknown: acme_tickets_update' }] });
  expect(errors).toEqual([['acme_tickets_create', new TypeError('param_missing: subject')], ['acme_broken', new Error('connect ECONNREFUSED 10.0.0.7:5432 password=hunter2')],
    ['acme_tickets_update', new TypeError('tool_unknown: acme_tickets_update')]]);

  // The tools are those of each request: with another list, a tool that was there is gone.
  tools = tools.slice(0, 1);
  expect((await mcp.listTools()).tools.map(({ name }) => name)).toEqual(['acme_tickets_get']);
  expect(await mcp.callTool({ name: 'acme_tickets_delete', arguments: {} })).toMatchObject({ isError: true, content: [{ type: 'text', text: 'tool_unknown: acme_tickets_delete' }] });
  await mcp.close();
});

test('a request from a web page is refused unless its origin is named, and the endpoint answers POST only', async () => {
  const calls: string[] = [];
  const tools = [tool('acme_tickets_get', 'read', () => { calls.push('ran'); return Promise.resolve(1); })];
  const post = (handle: ReturnType<typeof mcpHandler>, origin?: string) => handle(new Request('https://api.acme.test/mcp', { method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...(origin === undefined ? {} : { origin }) },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }) }), tools);
  const closed = mcpHandler({ name: 'acme', version: '1.0.0' }), open = mcpHandler({ name: 'acme', version: '1.0.0', origins: ['https://app.acme.test'] });
  expect([(await post(closed, 'https://app.acme.test')).status, (await post(open, 'https://evil.test')).status, (await post(open, 'null')).status]).toEqual([403, 403, 403]);
  for (const answer of [await post(closed), await post(open, 'https://app.acme.test')]) {
    expect(answer.status).toBe(200);
    // A request that names no protocol version is one of the older revisions, which the SDK answers as an event stream of one message.
    expect(await answer.text()).toContain('"name":"acme_tickets_get"');
  }
  expect((await closed(new Request('https://api.acme.test/mcp'), tools)).status).toBe(405);
  expect(calls).toEqual([]);
});

test('two requests answered at once each see their own tools', async () => {
  const handle = mcpHandler({ name: 'acme', version: '1.0.0' });
  const slow = (name: string) => tool(name, 'read', () => new Promise(resolve => { setTimeout(() => { resolve(name); }, 20); }));
  const [ana, rui] = await Promise.all([connect(handle, () => [slow('ana_only')], 'auto'), connect(handle, () => [slow('rui_only')], 'auto')]);
  const answers = await Promise.all([ana.mcp.listTools(), rui.mcp.listTools(), ana.mcp.callTool({ name: 'ana_only', arguments: {} }), rui.mcp.callTool({ name: 'rui_only', arguments: {} }),
    ana.mcp.callTool({ name: 'rui_only', arguments: {} })]);
  expect(answers.slice(0, 2).map(answer => ('tools' in answer ? (answer.tools as { name: string }[]).map(({ name }) => name) : []))).toEqual([['ana_only'], ['rui_only']]);
  expect(answers.slice(2)).toMatchObject([{ content: [{ text: '"ana_only"' }] }, { content: [{ text: '"rui_only"' }] }, { isError: true, content: [{ text: 'tool_unknown: rui_only' }] }]);
});

test('a client reads a connection through the pair of tools, a page at a time', async () => {
  const { fetch } = fakeFetch(fakePipedrive({ companyDomain: 'acme', apiToken: 'kit-token', persons: [{ id: 1, name: 'Ana Lima' }, { id: 2, name: 'Rui Costa' }] }));
  const key = signInWith(pipedrive, 'key');
  const tools = searchTools(agentTools(key, client(key, { token: 'kit-token', values: { companyDomain: 'acme' }, fetch })));
  const { mcp, sent } = await connect(mcpHandler({ name: 'acme', version: '1.0.0' }), () => tools, 'auto');
  expect((await mcp.listTools()).tools.map(({ name }) => name)).toEqual(['search_tools', 'run_tool']);
  const text = async (name: string, args: Record<string, unknown>) => {
    const { content } = await mcp.callTool({ name, arguments: args }) as { content: { text: string }[] };
    return JSON.parse(content[0]?.text ?? 'null') as unknown;
  };
  expect((await text('search_tools', { query: 'pipedrive persons list' }) as { name: string }[])[0]?.name).toBe('pipedrive_persons_list');
  const first = await text('run_tool', { name: 'pipedrive_persons_list', args: { limit: 1 } }) as { records: unknown[]; cursor: string };
  expect(first.records).toEqual([{ id: 1, name: 'Ana Lima' }]);
  expect(await text('run_tool', { name: 'pipedrive_persons_list', args: { limit: 1, cursor: first.cursor } })).toEqual({ records: [{ id: 2, name: 'Rui Costa' }], cursor: null });
  // Every request stood alone: the stateless revision, with no session.
  expect(sent.every(request => request.headers.get('mcp-protocol-version') === '2026-07-28' && !request.headers.has('mcp-session-id'))).toBe(true);
});
