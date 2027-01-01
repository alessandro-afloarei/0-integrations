import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { expect, onTestFinished, test } from 'vitest';
import { toolApprovals } from '0-integrations/approvals';
import { defineProvider } from '0-integrations/catalogue';
import { mcpHandler } from '0-integrations/mcp';
import { agentTools, searchTools } from '0-integrations/tools';
import { keyConnect, KIT_USER, openApp } from './support/derive.js';
import { serve } from './support/serve.js';
import { loopbackFetch, openWorld } from './support/world.js';

const id = { id: { in: 'path', type: 'integer', required: true } } as const;
const desk = defineProvider({ id: 'desk', name: 'Desk', auth: [{ kind: 'key' }], fields: [{ name: 'apiKey', title: 'API key', secret: true }], http: { baseUrl: 'https://api.desk.test' },
  operations: { 'tickets.get': { path: '/tickets/{id}', notFound: 'null', params: id, result: { id: 'integer' } }, 'tickets.delete': { method: 'DELETE', path: '/tickets/{id}', params: id } } });

test.each(['auto', 'legacy'] as const)('an assistant of the %s protocol deletes a ticket only after the person said yes to that one on the app\'s page, and only once', async mode => {
  const world = await openWorld(), app = await openApp(world, [desk]), tickets = new Set([7, 8]), asked = app.url;
  world.serve([{ url: ({ origin, pathname }) => origin === 'https://api.desk.test' && pathname.startsWith('/tickets/'), respond: request => {
    const ticket = Number(new URL(request.url).pathname.split('/')[2]), there = tickets.has(ticket);
    if (request.method === 'DELETE') tickets.delete(ticket);
    return there ? Response.json({ id: ticket }) : Response.json({}, { status: 404 });
  } }]);
  const { connection = '' } = await keyConnect(app, desk, { apiKey: 'kit-key' });

  // The app, as an adopter writes it: the assistant's endpoint, and the page where the person answers with the app's own sign-in.
  const approvals = toolApprovals({ keys: { ...app.keys, get: key => app.keys.get?.(key) ?? Promise.resolve(null) }, secret: 'kit-secret-of-32-characters-or-more', url: each => `${asked}/approve/${each}` });
  const mcp = mcpHandler({ name: 'kit-app', version: '1.0.0' });
  const server = await serve(async request => {
    const { pathname } = new URL(request.url);
    if (pathname === '/mcp') {
      const tools = agentTools(desk, await app.jobs.open(desk, connection, app.owner), { allow: ['read', 'delete'], connectUrl: `${app.url}/settings` });
      return mcp(request, searchTools(approvals.guard(tools, { person: app.owner.ownerId, scope: connection })));
    }
    const person = request.headers.get(KIT_USER) ?? '', question = pathname.slice('/approve/'.length);
    return Response.json(request.method === 'POST' ? await approvals.answer(question, person, await request.text() === 'yes') : await approvals.find(question, person));
  });
  onTestFinished(async () => {
    await server.close();
    await Promise.all([app.close(), world.close()]);
  });
  const page = async (said: string, person: string, answer?: string) => {
    const question = /\/approve\/(\S+) /u.exec(said)?.[1] ?? '';
    return await (await loopbackFetch(`${server.url}/approve/${question}`, { headers: { [KIT_USER]: person }, ...(answer === undefined ? {} : { method: 'POST', body: answer }) })).json();
  };
  const client = new Client({ name: 'kit-client', version: '1.0.0' }, { versionNegotiation: { mode } });
  await client.connect(new StreamableHTTPClientTransport(new URL(`${server.url}/mcp`), { fetch: loopbackFetch }));
  onTestFinished(() => client.close());
  const run = async (name: string, ticket: number) => ((await client.callTool({ name: 'run_tool', arguments: { name, args: { id: ticket } } })).content as { text: string }[])[0]?.text ?? '';

  expect(await run('desk_tickets_get', 7)).toBe('{"id":7}');
  const said = await run('desk_tickets_delete', 7);
  expect(said).toMatch(/^approval_required: a person has to say yes to this call first\. Give them this link, where they read what it does: http\S+ Once they say it is done, make this exact call again\.$/u);
  expect(await page(said, app.owner.ownerId)).toEqual({ tool: 'desk_tickets_delete', description: 'Desk tickets.delete (DELETE /tickets/{id}).', kind: 'delete', args: { id: 7 } });
  // Someone else cannot read it, nor say yes to it.
  expect([await page(said, 'someone-else'), await page(said, 'someone-else', 'yes')]).toEqual([null, false]);
  expect(await run('desk_tickets_delete', 7)).toBe(said);
  expect(tickets).toEqual(new Set([7, 8]));

  expect(await page(said, app.owner.ownerId, 'yes')).toBe(true);
  // The yes was to ticket 7, so ticket 8 is a question of its own.
  const other = await run('desk_tickets_delete', 8);
  expect(other).toContain('approval_required');
  expect(await run('desk_tickets_delete', 7)).not.toContain('approval_');
  expect(tickets).toEqual(new Set([8]));
  expect(await run('desk_tickets_delete', 7)).toContain('approval_required');

  expect(await page(other, app.owner.ownerId, 'no')).toBe(true);
  expect(await run('desk_tickets_delete', 8)).toBe('approval_denied: the person said no to this call. Do not make it again unless they ask for it.');
  expect(tickets).toEqual(new Set([8]));
  // What the app's store held of it says neither what nor whose.
  const kept = app.added.filter(([key]) => key.startsWith('approval:'));
  expect(kept.length).toBeGreaterThan(3);
  expect(JSON.stringify(kept)).not.toMatch(/desk|tickets|kit-owner/u);
});
